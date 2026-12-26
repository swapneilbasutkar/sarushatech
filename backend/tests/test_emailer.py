import asyncio

import httpx
import pytest
from emailer import DEFAULT_FROM, send_email
from fastapi import HTTPException


def send(**overrides):
    return asyncio.run(send_email(**{"to": ["a@example.com"], "subject": "Hi", "html": "<p>Hello</p>", **overrides}))


def test_sends_through_resend(web):
    assert send(idempotency_key="key-1", reply_to="team@example.com") == "email_1"
    [sent] = web.emails
    assert sent["body"] == {"from": "Sarusha <quotes@sarusha.test>", "to": ["a@example.com"], "subject": "Hi",
                            "html": "<p>Hello</p>", "reply_to": "team@example.com"}
    assert sent["headers"]["Authorization"] == "Bearer test-resend-key"
    assert sent["headers"]["Idempotency-Key"] == "key-1"


def test_optional_fields_are_left_out_and_sender_has_a_default(web, monkeypatch):
    monkeypatch.setenv("EMAIL_FROM", "")
    send()
    [sent] = web.emails
    assert sent["body"]["from"] == DEFAULT_FROM
    assert "reply_to" not in sent["body"]
    assert "Idempotency-Key" not in sent["headers"]


@pytest.mark.parametrize("upstream, raised", [(422, 422), (429, 429), (401, 502), (500, 502)])
def test_resend_errors_are_translated(web, upstream, raised):
    web.email_reply = lambda body: httpx.Response(upstream, text="upstream detail")
    with pytest.raises(HTTPException) as error:
        send()
    assert error.value.status_code == raised
    assert "upstream detail" not in error.value.detail


def test_missing_key_is_503(web, monkeypatch):
    monkeypatch.delenv("RESEND_API_KEY")
    with pytest.raises(HTTPException) as error:
        send()
    assert error.value.status_code == 503
    assert web.emails == []


def test_unsafe_email_is_never_sent(web):
    with pytest.raises(ValueError):
        send(html='<a href="http://example.com">x</a>')
    assert web.emails == []
