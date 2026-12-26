import asyncio

import server
from catalog_seed import CATEGORIES
from fastapi.testclient import TestClient


def test_startup_seeds_an_empty_catalog_in_order():
    with TestClient(server.app) as client:
        categories = client.get("/api/categories").json()
    assert [c["id"] for c in categories] == [c["id"] for c in CATEGORIES]
    assert [c["order"] for c in categories] == list(range(len(CATEGORIES)))
    assert categories[0]["models"][0]["name"] == CATEGORIES[0]["models"][0]["name"]


def test_seeding_never_overwrites_an_existing_catalog(mongo):
    mongo.categories.insert_one({"id": "mine", "name": "Edited by the owner"})
    asyncio.run(server.seed_catalog())
    assert [c["id"] for c in mongo.categories.find()] == ["mine"]


def test_seed_slugs_identify_one_model_each():
    """Admin model routes look models up by slug, so slugs must be present and unique within a category."""
    assert len({c["id"] for c in CATEGORIES}) == len(CATEGORIES)
    for category in CATEGORIES:
        slugs = [server.model_slug(m) for m in category["models"]]
        assert all(slugs) and len(set(slugs)) == len(slugs), category["id"]


def test_indexes_make_ids_unique(mongo):
    asyncio.run(server.ensure_indexes())
    for collection in ("quotes", "categories"):
        assert mongo[collection].index_information()["id"]["unique"] is True
    assert "session_created" in mongo.chat_messages.index_information()


def test_categories_are_public_and_sorted(client, mongo):
    mongo.categories.insert_many([{"id": "b", "name": "B", "order": 2},
                                  {"id": "a", "name": "A", "order": 1, "internal_note": "hidden"}])
    categories = client.get("/api/categories").json()
    assert [c["id"] for c in categories] == ["a", "b"]
    assert "internal_note" not in categories[0] and "_id" not in categories[0]
