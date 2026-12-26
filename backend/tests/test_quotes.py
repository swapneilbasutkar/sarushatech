from types import SimpleNamespace

import httpx
import pytest
import server

INBOX = "inbox@sarusha.test"
VISITOR = "asha@example.com"
QUOTE = {
    "name": "Asha Rao", "company": "Acme", "phone": "+91 98765 43210", "email": VISITOR,
    "category": "Servers", "product": "PowerEdge R760", "quantity": "3", "message": "Need these in March",
}


def submit(client, **overrides):
    return client.post("/api/quotes", json={**QUOTE, **overrides})


def test_valid_quote_is_stored_and_acknowledged(client, web, mongo):
    response = submit(client)

    assert response.status_code == 200
    [stored] = mongo.quotes.find()
    assert response.json() == {"id": stored["id"], "status": "received"}
    assert {k: stored[k] for k in QUOTE} == QUOTE
    assert stored["status"] == "New"
    assert stored["source"] == "form"
    assert stored["chat_transcript"] == []


def test_visitor_cannot_set_internal_fields(client, web, mongo):
    submit(client, id="chosen", status="Closed", chat_transcript=[{"role": "user", "content": "fake"}])

    [stored] = mongo.quotes.find()
    assert stored["id"] != "chosen"
    assert stored["status"] == "New"
    assert stored["chat_transcript"] == []


@pytest.mark.parametrize("field, value", [
    ("name", "A"), ("name", "x" * 81), ("phone", "12345"), ("phone", "1" * 21), ("email", "not-an-email"),
    ("message", "x" * 2001), ("source", "carrier-pigeon"),
], ids=["short-name", "long-name", "short-phone", "long-phone", "bad-email", "long-message", "bad-source"])
def test_invalid_quote_is_rejected(client, web, mongo, field, value):
    response = submit(client, **{field: value})
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]
    assert mongo.quotes.count_documents({}) == 0
    assert web.emails == []


@pytest.mark.parametrize("field", ["name", "phone", "email"])
def test_required_fields(client, web, field):
    body = {k: v for k, v in QUOTE.items() if k != field}
    response = client.post("/api/quotes", json=body)
    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]


@pytest.mark.xfail(strict=True, raises=IndexError,
                   reason="Bug: a whitespace-only name is accepted, then name.split()[0] crashes _notify, so the "
                          "thank-you email is never sent and email_status stays 'pending'")
def test_blank_name_is_rejected(client, web):
    assert submit(client, name="   ").status_code == 422


# --- Chat transcript ------------------------------------------------------------------------------
def test_chat_quote_carries_its_own_conversation_in_order(client, web, mongo):
    mongo.chat_messages.insert_many([
        {"session_id": "session-1", "role": "assistant", "content": "How many users?", "created_at": "2026-01-01T10:01"},
        {"session_id": "session-1", "role": "user", "content": "Need a <NAS>", "created_at": "2026-01-01T10:00"},
        {"session_id": "session-2", "role": "user", "content": "someone else", "created_at": "2026-01-01T10:00"},
    ])

    submit(client, source="chat", chat_session_id="session-1")

    [stored] = mongo.quotes.find()
    assert stored["chat_transcript"] == [{"role": "user", "content": "Need a <NAS>"},
                                         {"role": "assistant", "content": "How many users?"}]
    html = web.email_to(INBOX)["body"]["html"]
    assert "Visitor:</strong> Need a &lt;NAS&gt;" in html
    assert "Assistant:</strong> How many users?" in html
    assert "someone else" not in html
    assert "Need a" not in web.email_to(VISITOR)["body"]["html"]


@pytest.mark.xfail(strict=True, raises=AssertionError,
                   reason="Bug: the transcript takes the oldest 40 messages, so after a long chat the team does not "
                          "see what the visitor said just before asking for the quote")
def test_long_chat_transcript_includes_the_latest_message(client, web, mongo):
    mongo.chat_messages.insert_many([
        {"session_id": "session-1", "role": "user", "content": f"message {i}", "created_at": f"2026-01-01T10:{i:02}"}
        for i in range(45)])
    submit(client, source="chat", chat_session_id="session-1")
    [stored] = mongo.quotes.find()
    assert stored["chat_transcript"][-1]["content"] == "message 44"


# --- Rate limit -----------------------------------------------------------------------------------
def test_sixth_quote_from_same_address_is_refused(client, web, mongo):
    assert [submit(client).status_code for _ in range(6)] == [200] * 5 + [429]
    assert mongo.quotes.count_documents({}) == 5


def test_rate_limit_is_per_address(client, web):
    for _ in range(5):
        submit(client)
    response = client.post("/api/quotes", json=QUOTE, headers={"X-Forwarded-For": "203.0.113.9, 10.0.0.1"})
    assert response.status_code == 200


def test_rate_limit_expires_after_ten_minutes(client, web, monkeypatch):
    clock = SimpleNamespace(now=1000.0)
    monkeypatch.setattr(server, "time", SimpleNamespace(time=lambda: clock.now))
    for _ in range(5):
        submit(client)
    clock.now += 599
    assert submit(client).status_code == 429
    clock.now += 2
    assert submit(client).status_code == 200


# --- Emails ---------------------------------------------------------------------------------------
def test_team_and_visitor_are_both_emailed(client, web, mongo):
    mongo.categories.insert_one({"id": "servers", "name": "Servers"})

    quote_id = submit(client).json()["id"]

    assert len(web.emails) == 2
    team, visitor = web.email_to(INBOX), web.email_to(VISITOR)
    assert team["headers"]["Idempotency-Key"] == f"quote-{quote_id}"
    assert "PowerEdge R760" in team["body"]["subject"] and "Asha Rao" in team["body"]["subject"]
    for value in ("Acme", "+91 98765 43210", VISITOR, "Need these in March"):
        assert value in team["body"]["html"]

    assert visitor["headers"]["Idempotency-Key"] == f"thanks-{quote_id}"
    assert visitor["body"]["reply_to"] == INBOX
    assert "Hi Asha," in visitor["body"]["html"]
    assert "for <strong>Servers</strong>" in visitor["body"]["html"]

    [stored] = mongo.quotes.find()
    assert (stored["email_status"], stored["thanks_status"]) == ("sent", "sent")


@pytest.mark.parametrize("failing, email_status, thanks_status", [
    (INBOX, "failed", "sent"),
    (VISITOR, "sent", "failed"),
])
def test_one_failed_email_keeps_the_quote_and_still_sends_the_other(client, web, mongo, failing, email_status,
                                                                    thanks_status):
    web.email_reply = lambda body: httpx.Response(500 if body["to"] == [failing] else 200, json={})

    assert submit(client).status_code == 200

    assert len(web.emails) == 2
    [stored] = mongo.quotes.find()
    assert (stored["email_status"], stored["thanks_status"]) == (email_status, thanks_status)


def test_quote_is_accepted_when_email_is_not_configured(client, web, mongo, monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY")
    assert submit(client).status_code == 200
    [stored] = mongo.quotes.find()
    assert (stored["email_status"], stored["thanks_status"]) == ("failed", "failed")


def test_user_input_is_escaped_in_the_team_email(client, web):
    submit(client, name="Eve <script>", company="<img src=x>", product="A&B", message="<b>hi</b>\nline two")

    html = web.email_to(INBOX)["body"]["html"]
    for raw in ("<script>", "<img", "<b>"):
        assert raw not in html
    assert "Eve &lt;script&gt;" in html
    assert "A&amp;B" in html
    assert "&lt;b&gt;hi&lt;/b&gt;<br>line two" in html


def test_visitor_email_never_repeats_free_text(client, web):
    """Anyone can enter someone else's address, so the thank-you must not relay what they typed."""
    submit(client, name="Win at evil.example!", category="Visit evil.example", message="Visit evil.example")

    html = web.email_to(VISITOR)["body"]["html"]
    assert "evil.example" not in html
    assert "Hello," in html
