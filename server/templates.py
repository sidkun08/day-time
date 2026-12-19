from copy import deepcopy

from db import templates_collection

TEMPLATE_VERSION = 2

# All times are minutes since midnight.
# Day window is 08:00 - 24:00 (sleep is 00:00 - 08:00).
FIXED_BLOCKS = [
    {"id": "sleep", "title": "Sleep", "kind": "sleep", "startMin": 0, "endMin": 480},
    {"id": "breakfast", "title": "Breakfast", "kind": "meal", "startMin": 630, "endMin": 690},
    {"id": "lunch", "title": "Lunch", "kind": "meal", "startMin": 780, "endMin": 840},
    {"id": "dinner", "title": "Dinner", "kind": "meal", "startMin": 1230, "endMin": 1290},
]

WORK_WINDOWS = [
    {"startMin": 480, "endMin": 630},   # 08:00 - 10:30
    {"startMin": 690, "endMin": 780},   # 11:30 - 13:00
    {"startMin": 840, "endMin": 1230},  # 14:00 - 20:30
    {"startMin": 1290, "endMin": 1440}, # 21:30 - 24:00
]

WEEKDAY_TEMPLATE = {
    "_id": "weekday",
    "version": TEMPLATE_VERSION,
    "name": "Weekday",
    "workWindows": deepcopy(WORK_WINDOWS),
    "fixedBlocks": deepcopy(FIXED_BLOCKS),
    "targets": {"low": 420, "medium": 540, "high": 660},  # 7h / 9h / 11h
}

WEEKEND_TEMPLATE = {
    "_id": "weekend",
    "version": TEMPLATE_VERSION,
    "name": "Weekend",
    "workWindows": deepcopy(WORK_WINDOWS),
    "fixedBlocks": deepcopy(FIXED_BLOCKS),
    "targets": {"low": 360, "medium": 480, "high": 600},  # 6h / 8h / 10h
}


def default_templates():
    return [deepcopy(WEEKDAY_TEMPLATE), deepcopy(WEEKEND_TEMPLATE)]


def seed_templates():
    """Insert or upgrade default templates when their version changes."""
    collection = templates_collection()
    for template in default_templates():
        existing = collection.find_one({"_id": template["_id"]})
        if existing is None or existing.get("version") != TEMPLATE_VERSION:
            collection.replace_one({"_id": template["_id"]}, template, upsert=True)


def template_id_for_date(day):
    """Resolve the template id from a datetime.date (Sat/Sun -> weekend)."""
    return "weekend" if day.weekday() >= 5 else "weekday"
