import re
from datetime import datetime, timedelta, timezone

import pytest
import server

# Taken from the app itself, so a new admin route is covered as soon as it exists.
ADMIN_ROUTES = sorted((method.upper(), re.sub(r"\{(\w+)\}", lambda m: "photo" if m[1] == "kind" else "x", path))
                      for path, methods in server.app.openapi()["paths"].items() if path.startswith("/api/admin")
                      for method in methods)

MODEL = {"brand": "Dell EMC", "name": "PowerEdge R760", "highlights": "2U rack", "specs": ["Dual Xeon"],
         "photo": "p/old.jpg", "spec_pdf": "p/old.pdf", "spec_name": "old.pdf"}
MODEL_URL = "/api/admin/categories/servers/models/dell-emc-poweredge-r760"


@pytest.fixture
def catalog(mongo):
    """Store one category with two models; returns a function that reads it back."""
    mongo.categories.insert_one({
        "id": "servers", "name": "Servers", "image": "/img/servers.jpg", "order": 4, "brands": ["Dell EMC", "HPE"],
        "models": [{"brand": "HPE", "name": "DL380"}, dict(MODEL)]})
    return lambda: mongo.categories.find_one({"id": "servers"}, {"_id": 0})


# --- Access ---------------------------------------------------------------------------------------
def test_admin_route_list_is_complete():
    """The parametrized access tests below are only as good as this list."""
    assert ("GET", "/api/admin/quotes") in ADMIN_ROUTES
    assert ("POST", "/api/admin/categories/x/models/x/photo") in ADMIN_ROUTES
    assert len(ADMIN_ROUTES) >= 7


@pytest.mark.parametrize("method, path", ADMIN_ROUTES)
def test_admin_routes_require_sign_in(client, method, path):
    assert client.request(method, path).status_code == 401


@pytest.mark.parametrize("method, path", ADMIN_ROUTES)
def test_admin_routes_refuse_other_signed_in_users(client, web, make_token, method, path):
    web.add_user("user_other", "visitor@example.com")
    response = client.request(method, path, headers={"Authorization": f"Bearer {make_token('user_other')}"})
    assert response.status_code == 403


@pytest.mark.parametrize("method, path", ADMIN_ROUTES)
def test_admin_routes_are_unavailable_without_clerk(client, monkeypatch, method, path):
    monkeypatch.delenv("CLERK_SECRET_KEY")
    assert client.request(method, path).status_code == 503


def test_admin_me(admin, web):
    response = admin.get("/api/admin/me")
    assert response.status_code == 200
    assert response.json() == {"is_admin": True, "email": "boss@sarusha.test"}
    assert web.clerk_calls[0].headers["Authorization"] == "Bearer sk_test_dummy"


def test_admin_email_list_ignores_case_and_spaces(admin, web, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAIL", "someone@sarusha.test, BOSS@Sarusha.test ,")
    web.add_user("user_admin", "Boss@Sarusha.Test")
    assert admin.get("/api/admin/me").status_code == 200


@pytest.mark.parametrize("configured", ["boss@sarusha.test", ""])
def test_unverified_primary_email_is_refused(admin, web, monkeypatch, configured):
    monkeypatch.setenv("ADMIN_EMAIL", configured)
    web.add_user("user_admin", "boss@sarusha.test", verification={"status": "unverified"})
    assert admin.get("/api/admin/me").status_code == 403


def test_matching_secondary_email_is_refused(admin, web):
    web.add_user("user_admin", "other@example.com")
    web.clerk_users["user_admin"]["email_addresses"].append(
        {"id": "idn_2", "email_address": "boss@sarusha.test", "verification": {"status": "verified"}})
    assert admin.get("/api/admin/me").status_code == 403


@pytest.mark.xfail(strict=True, raises=AttributeError,
                   reason="Bug: Clerk's API allows verification: null on an email address; None.get('status') then "
                          "makes every admin route return 500 instead of 403")
def test_email_without_verification_is_refused(admin, web):
    web.add_user("user_admin", "boss@sarusha.test", verification=None)
    assert admin.get("/api/admin/me").status_code == 403


def test_user_unknown_to_clerk_is_refused(admin, web):
    web.clerk_users.clear()
    assert admin.get("/api/admin/me").status_code == 401


# --- Quotes ---------------------------------------------------------------------------------------
def add_quote(mongo, quote_id, created_at="2026-01-01T00:00:00+00:00", **extra):
    mongo.quotes.insert_one({"id": quote_id, "name": "Asha", "phone": "9876543210", "email": "asha@example.com",
                             "status": "New", "created_at": created_at, **extra})


def test_quotes_are_listed_newest_first(admin, mongo):
    add_quote(mongo, "old", "2026-01-01T00:00:00+00:00")
    add_quote(mongo, "new", "2026-02-01T00:00:00+00:00", email_status="failed")
    quotes = admin.get("/api/admin/quotes").json()
    assert [(q["id"], q["email_status"]) for q in quotes] == [("new", "failed"), ("old", "pending")]


def test_quote_status_update(admin, mongo):
    add_quote(mongo, "q1")
    add_quote(mongo, "q2")
    response = admin.patch("/api/admin/quotes/q1", json={"status": "Contacted"})
    assert response.json() == {"id": "q1", "status": "Contacted"}
    assert {q["id"]: q["status"] for q in mongo.quotes.find()} == {"q1": "Contacted", "q2": "New"}


def test_quote_status_errors(admin, mongo):
    add_quote(mongo, "q1")
    assert admin.patch("/api/admin/quotes/nope", json={"status": "Closed"}).status_code == 404
    assert admin.patch("/api/admin/quotes/q1", json={"status": "Lost"}).status_code == 422
    assert mongo.quotes.find_one({"id": "q1"})["status"] == "New"


# --- Categories -----------------------------------------------------------------------------------
def test_category_update_keeps_media_and_specs(admin, catalog):
    response = admin.put("/api/admin/categories/servers", json={
        "name": "Rack Servers", "brands": [" Dell EMC ", "  "], "delivers": ["", " AMC "],
        "models": [{"brand": "Dell EMC", "name": "PowerEdge R760", "highlights": "New text"},
                   {"brand": "Lenovo", "name": "SR650"}]})

    assert response.status_code == 200
    stored = catalog()
    assert response.json()["models"] == stored["models"]
    assert (stored["name"], stored["brands"], stored["delivers"]) == ("Rack Servers", ["Dell EMC"], ["AMC"])
    assert (stored["image"], stored["order"]) == ("/img/servers.jpg", 4)
    kept, added = stored["models"]
    assert kept == {**MODEL, "highlights": "New text"}
    assert added["name"] == "SR650" and added["photo"] == "" and added["specs"] == []


def test_category_update_uses_new_specs_when_given(admin, catalog):
    admin.put("/api/admin/categories/servers", json={
        "name": "Servers", "models": [{"brand": "Dell EMC", "name": "PowerEdge R760", "specs": ["Quad Xeon"]}]})
    [model] = catalog()["models"]
    assert model["specs"] == ["Quad Xeon"]
    assert model["photo"] == "p/old.jpg"


def test_category_update_errors(admin, catalog):
    assert admin.put("/api/admin/categories/nope", json={"name": "X"}).status_code == 404
    assert admin.put("/api/admin/categories/servers", json={"name": ""}).status_code == 422
    assert catalog()["name"] == "Servers"


def test_specs_are_trimmed_and_capped(admin, catalog):
    specs = ["  32 GB RAM ", "   ", "x" * 250] + [f"line {i}" for i in range(50)]

    response = admin.put(f"{MODEL_URL}/specs", json={"specs": specs})

    saved = response.json()["specs"]
    assert saved[:3] == ["32 GB RAM", "x" * 200, "line 0"]
    assert len(saved) == 40
    other, target = catalog()["models"]
    assert target == {**MODEL, "specs": saved}
    assert other == {"brand": "HPE", "name": "DL380"}


@pytest.mark.parametrize("path, detail", [
    ("/api/admin/categories/nope/models/x", "Category not found"),
    ("/api/admin/categories/servers/models/nope", "Model not found"),
])
def test_unknown_model_is_404(admin, catalog, s3, path, detail):
    specs = admin.put(f"{path}/specs", json={"specs": []})
    upload = admin.post(f"{path}/photo", files={"file": ("a.png", b"img")})
    for response in (specs, upload):
        assert (response.status_code, response.json()["detail"]) == (404, detail)
    assert s3.calls == []


# --- Uploads --------------------------------------------------------------------------------------
def test_photo_upload_is_stored_recorded_and_served(admin, catalog, mongo, s3):
    response = admin.post(f"{MODEL_URL}/photo", files={"file": ("Front View.PNG", b"img-bytes", "text/html")})

    assert response.status_code == 200
    path = response.json()["path"]
    assert re.fullmatch(r"sarusha-technologies/products/servers/[0-9a-f-]{36}\.png", path)
    assert s3.objects["test-bucket", path] == {"Body": b"img-bytes", "ContentType": "image/png"}
    other, target = catalog()["models"]
    assert target == {**MODEL, "photo": path}
    assert "photo" not in other
    [record] = mongo.files.find()
    assert record["storage_path"] == path
    assert (record["public"], record["is_deleted"], record["size"]) == (True, False, 9)
    assert (record["owner_id"], record["original_filename"]) == ("user_admin", "Front View.PNG")

    served = admin.get(f"/api/media/{path}", headers={"Authorization": ""})
    assert (served.content, served.headers["content-type"]) == (b"img-bytes", "image/png")


def test_spec_sheet_upload_updates_pdf_and_its_name(admin, catalog, s3):
    response = admin.post(f"{MODEL_URL}/spec", files={"file": ("R760.pdf", b"%PDF-1.7")})
    assert catalog()["models"][1] == {**MODEL, "spec_pdf": response.json()["path"], "spec_name": "R760.pdf"}


@pytest.mark.parametrize("kind, filename", [("photo", "a.svg"), ("photo", "a.pdf"), ("photo", "png"),
                                            ("spec", "a.png"), ("spec", "a.pdf.exe")])
def test_upload_of_wrong_type_is_refused(admin, catalog, mongo, s3, kind, filename):
    response = admin.post(f"{MODEL_URL}/{kind}", files={"file": (filename, b"data")})
    assert response.status_code == 400
    assert s3.calls == [] and mongo.files.count_documents({}) == 0


@pytest.mark.parametrize("kind, filename, megabytes", [("photo", "a.jpg", 5), ("spec", "a.pdf", 15)])
def test_upload_size_limit(admin, catalog, s3, kind, filename, megabytes):
    limit = megabytes * 1024 * 1024
    too_big = admin.post(f"{MODEL_URL}/{kind}", files={"file": (filename, b"x" * (limit + 1))})
    assert too_big.status_code == 413
    assert f"{megabytes} MB" in too_big.json()["detail"]
    assert s3.calls == []
    assert admin.post(f"{MODEL_URL}/{kind}", files={"file": (filename, b"x" * limit)}).status_code == 200


def test_unknown_upload_kind_is_refused(admin, catalog, s3):
    assert admin.post(f"{MODEL_URL}/video", files={"file": ("a.png", b"x")}).status_code == 422


def test_failed_upload_changes_nothing(admin, catalog, mongo, s3):
    s3.fail = True
    response = admin.post(f"{MODEL_URL}/photo", files={"file": ("a.png", b"img")})
    assert response.status_code == 503
    assert catalog()["models"][1] == MODEL
    assert mongo.files.count_documents({}) == 0


# --- Chat insights --------------------------------------------------------------------------------
def add_question(mongo, content, session="s1", days_ago=0, role="user"):
    created = datetime.now(timezone.utc) - timedelta(days=days_ago)
    mongo.chat_messages.insert_one({"session_id": session, "role": role, "content": content,
                                    "created_at": created.isoformat()})


def test_chat_insights(admin, mongo):
    mongo.categories.insert_many([
        {"id": "firewalls", "name": "Firewalls & Cybersecurity", "brands": ["Sophos"]},
        {"id": "projectors", "name": "Projectors", "brands": ["Epson"]}])
    add_question(mongo, "Do you sell firewalls?", days_ago=10)
    add_question(mongo, "do you sell firewalls", session="s2", days_ago=2)
    add_question(mongo, "Is Sophos in stock?", session="s2", days_ago=1)
    add_question(mongo, "Yes, Epson projectors too", session="s2", role="assistant")
    add_quote(mongo, "q1", source="chat")
    add_quote(mongo, "q2", source="form")

    data = admin.get("/api/admin/chat-insights").json()

    assert (data["total_questions"], data["conversations"], data["last_7_days"], data["chat_quotes"]) == (3, 2, 2, 1)
    assert data["topics"] == [{"name": "Firewalls & Cybersecurity", "count": 3}]
    assert data["brands"] == [{"name": "Sophos", "count": 1}]
    assert data["repeated"] == [{"question": "do you sell firewalls", "count": 2}]
    assert [r["question"] for r in data["recent"]] == ["Is Sophos in stock?", "do you sell firewalls",
                                                       "Do you sell firewalls?"]


def test_chat_insights_without_any_chats(admin):
    assert admin.get("/api/admin/chat-insights").json() == {
        "total_questions": 0, "conversations": 0, "last_7_days": 0, "chat_quotes": 0,
        "topics": [], "brands": [], "repeated": [], "recent": []}


@pytest.mark.xfail(strict=True, raises=AssertionError,
                   reason="Bug: brands are matched as substrings, so a question about HPE is also counted for HP")
def test_chat_insights_match_whole_brand_names(admin, mongo):
    mongo.categories.insert_one({"id": "c", "name": "Computers", "brands": ["HP", "HPE"]})
    add_question(mongo, "Price of an HPE ProLiant?")
    assert admin.get("/api/admin/chat-insights").json()["brands"] == [{"name": "HPE", "count": 1}]


@pytest.mark.xfail(strict=True, raises=AssertionError,
                   reason="Bug: rstrip('s') turns 'access' (Access Points) into 'acce', which matches 'accept'")
def test_chat_insights_do_not_match_unrelated_words(admin, mongo):
    mongo.categories.insert_one({"id": "networking", "name": "Network Routers & Access Points", "brands": []})
    add_question(mongo, "Do you accept credit cards?")
    assert admin.get("/api/admin/chat-insights").json()["topics"] == []
