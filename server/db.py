import os

import certifi
from bson import ObjectId
from bson.errors import InvalidId
from pymongo import MongoClient

_client = None


def get_client():
    global _client
    if _client is None:
        uri = os.environ.get("MONGODB_URI", "mongodb://localhost:27017")
        _client = MongoClient(uri, tlsCAFile=certifi.where())
    return _client


def get_db():
    name = os.environ.get("MONGODB_DB", "day_time")
    return get_client()[name]


def entries_collection():
    return get_db()["entries"]


def templates_collection():
    return get_db()["templates"]


def schedules_collection():
    return get_db()["schedules"]


def init_db():
    entries_collection().create_index([("days", 1)])
    schedules_collection().create_index([("date", 1)], unique=True)


def serialize(doc):
    """Convert a MongoDB document into a JSON-friendly dict with string ids."""
    if doc is None:
        return None
    result = dict(doc)
    if "_id" in result:
        result["id"] = str(result.pop("_id"))
    return result


def parse_object_id(value):
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        return None
