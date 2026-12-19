from datetime import date, datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from db import (  # noqa: E402
    entries_collection,
    init_db,
    parse_object_id,
    schedules_collection,
    serialize,
    templates_collection,
)
from scheduler import build_schedule
from templates import seed_templates, template_id_for_date

app = Flask(__name__)
CORS(app)

PRIORITIES = {"low", "medium", "high"}
DAY_TYPES = {"weekday", "weekend"}
ENTRY_KINDS = {"work", "break"}


def error(message, status=400):
    return jsonify({"error": message}), status


def parse_date(value):
    if not value:
        return date.today()
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (ValueError, TypeError) as exc:
        raise ValueError("date must be formatted YYYY-MM-DD") from exc


def validate_entry_payload(data):
    if not isinstance(data, dict):
        raise ValueError("request body must be a JSON object")

    raw_date = data.get("date")
    if not isinstance(raw_date, str) or not raw_date:
        raise ValueError("date is required (YYYY-MM-DD)")
    date_str = parse_date(raw_date).isoformat()

    title = data.get("title")
    if not isinstance(title, str) or not title.strip():
        raise ValueError("title is required")

    start_min = data.get("startMin")
    if isinstance(start_min, bool) or not isinstance(start_min, int):
        raise ValueError("startMin must be an integer")
    if start_min < 0 or start_min >= 1440:
        raise ValueError("startMin must be between 0 and 1439")

    duration = data.get("durationMin")
    if isinstance(duration, bool) or not isinstance(duration, int) or duration <= 0:
        raise ValueError("durationMin must be a positive integer")
    if start_min + duration > 1440:
        raise ValueError("event must end by 24:00")

    kind = data.get("kind")
    if kind not in ENTRY_KINDS:
        raise ValueError("kind must be work or break")

    priority = data.get("priority")
    if priority not in PRIORITIES:
        raise ValueError("priority must be low, medium, or high")

    completed = data.get("completed", False)
    if not isinstance(completed, bool):
        raise ValueError("completed must be a boolean")

    return {
        "date": date_str,
        "title": title.strip(),
        "startMin": start_min,
        "durationMin": duration,
        "kind": kind,
        "priority": priority,
        "completed": completed,
    }


def validate_template_payload(data):
    if not isinstance(data, dict):
        raise ValueError("request body must be a JSON object")

    updates = {}
    if "name" in data:
        if not isinstance(data["name"], str) or not data["name"].strip():
            raise ValueError("name must be a non-empty string")
        updates["name"] = data["name"].strip()

    if "targets" in data:
        targets = data["targets"]
        if not isinstance(targets, dict):
            raise ValueError("targets must be an object")
        for tier in PRIORITIES:
            value = targets.get(tier)
            if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
                raise ValueError(f"targets.{tier} must be a positive integer")
        updates["targets"] = {tier: targets[tier] for tier in PRIORITIES}

    for field in ("workWindows", "fixedBlocks"):
        if field in data:
            items = data[field]
            if not isinstance(items, list):
                raise ValueError(f"{field} must be a list")
            for item in items:
                if not isinstance(item, dict):
                    raise ValueError(f"{field} entries must be objects")
                start = item.get("startMin")
                end = item.get("endMin")
                for value in (start, end):
                    if isinstance(value, bool) or not isinstance(value, int):
                        raise ValueError(f"{field} startMin/endMin must be integers")
                if start < 0 or end <= start or end > 1440:
                    raise ValueError(f"{field} times must satisfy 0 <= startMin < endMin <= 1440")
            updates[field] = items

    return updates


def generate_schedule(date_value, productivity):
    if productivity not in PRIORITIES:
        raise ValueError("productivity must be low, medium, or high")

    day = parse_date(date_value)
    date_str = day.isoformat()
    template_id = template_id_for_date(day)
    template = templates_collection().find_one({"_id": template_id})
    if template is None:
        raise RuntimeError(f"Template {template_id} is missing")

    entries = [
        serialize(doc) for doc in entries_collection().find({"date": date_str})
    ]
    result = build_schedule(template, entries, productivity)

    doc = {
        "date": date_str,
        "templateId": template_id,
        "productivity": productivity,
        "blocks": result["blocks"],
        "unscheduled": result["unscheduled"],
        "scheduledMin": result["scheduledMin"],
        "targetMin": result["targetMin"],
        "generatedAt": datetime.now(timezone.utc).isoformat(),
    }
    schedules_collection().update_one(
        {"date": date_str},
        {"$set": doc},
        upsert=True,
    )
    saved = schedules_collection().find_one({"date": date_str})
    return serialize(saved)


@app.route("/")
def health():
    return jsonify({"status": "ok"})


@app.route("/api/templates", methods=["GET"])
def list_templates():
    docs = templates_collection().find({})
    return jsonify([serialize(doc) for doc in docs])


@app.route("/api/templates/<template_id>", methods=["PUT"])
def update_template(template_id):
    if template_id not in DAY_TYPES:
        return error("unknown template", 404)
    try:
        updates = validate_template_payload(request.get_json(silent=True))
    except ValueError as exc:
        return error(str(exc))

    if not updates:
        return error("no valid fields to update")

    result = templates_collection().update_one({"_id": template_id}, {"$set": updates})
    if result.matched_count == 0:
        return error("unknown template", 404)
    return jsonify(serialize(templates_collection().find_one({"_id": template_id})))


@app.route("/api/entries", methods=["GET"])
def list_entries():
    date_value = request.args.get("date")
    query = {}
    if date_value is not None:
        try:
            query = {"date": parse_date(date_value).isoformat()}
        except ValueError as exc:
            return error(str(exc))
    docs = entries_collection().find(query)
    return jsonify([serialize(doc) for doc in docs])


@app.route("/api/entries", methods=["POST"])
def create_entry():
    try:
        payload = validate_entry_payload(request.get_json(silent=True))
    except ValueError as exc:
        return error(str(exc))

    result = entries_collection().insert_one(payload)
    doc = entries_collection().find_one({"_id": result.inserted_id})
    return jsonify(serialize(doc)), 201


@app.route("/api/entries/<entry_id>", methods=["PUT"])
def update_entry(entry_id):
    object_id = parse_object_id(entry_id)
    if object_id is None:
        return error("invalid entry id")

    existing = entries_collection().find_one({"_id": object_id})
    if existing is None:
        return error("entry not found", 404)

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("request body must be a JSON object")

    merged = {
        "date": data.get("date", existing.get("date")),
        "title": data.get("title", existing.get("title")),
        "startMin": data.get("startMin", existing.get("startMin")),
        "durationMin": data.get("durationMin", existing.get("durationMin")),
        "kind": data.get("kind", existing.get("kind")),
        "priority": data.get("priority", existing.get("priority")),
        "completed": data.get("completed", existing.get("completed", False)),
    }
    try:
        payload = validate_entry_payload(merged)
    except ValueError as exc:
        return error(str(exc))

    entries_collection().update_one({"_id": object_id}, {"$set": payload})
    return jsonify(serialize(entries_collection().find_one({"_id": object_id})))


@app.route("/api/entries/<entry_id>", methods=["DELETE"])
def delete_entry(entry_id):
    object_id = parse_object_id(entry_id)
    if object_id is None:
        return error("invalid entry id")

    result = entries_collection().delete_one({"_id": object_id})
    if result.deleted_count == 0:
        return error("entry not found", 404)
    return jsonify({"deleted": entry_id})


@app.route("/api/schedule", methods=["GET"])
def get_schedule():
    date_value = request.args.get("date")
    productivity = request.args.get("productivity")

    if productivity is not None:
        try:
            return jsonify(generate_schedule(date_value, productivity))
        except ValueError as exc:
            return error(str(exc))

    try:
        day = parse_date(date_value)
    except ValueError as exc:
        return error(str(exc))

    saved = schedules_collection().find_one({"date": day.isoformat()})
    if saved is None:
        return error("No schedule generated for this date", 404)
    return jsonify(serialize(saved))


@app.route("/api/schedule/generate", methods=["POST"])
def generate_schedule_route():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error("request body must be a JSON object")

    date_value = data.get("date")
    productivity = data.get("productivity")
    try:
        schedule = generate_schedule(date_value, productivity)
    except ValueError as exc:
        return error(str(exc))
    return jsonify(schedule)


init_db()
seed_templates()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080)
