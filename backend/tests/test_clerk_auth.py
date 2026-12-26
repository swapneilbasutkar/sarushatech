import time
from types import SimpleNamespace

import clerk_auth
import jwt
import pytest
import requests
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient
from urllib3 import HTTPHeaderDict


# --- Session tokens -------------------------------------------------------------------------------
def assert_rejected(token):
    with pytest.raises(HTTPException) as error:
        clerk_auth.verify_session_token(token)
    assert error.value.status_code == 401


def test_valid_token_returns_its_claims(make_token, jwks):
    assert clerk_auth.verify_session_token(make_token("user_1"))["sub"] == "user_1"
    clerk_auth.verify_session_token(make_token("user_2"))
    [request] = jwks  # keys are fetched once, then cached
    assert request.full_url == "https://api.clerk.com/v1/jwks"
    assert request.get_header("Authorization") == "Bearer sk_test_dummy"


def test_expired_token_is_rejected(make_token):
    assert_rejected(make_token(expires_in=-30))


def test_token_signed_by_another_key_is_rejected(make_token):
    other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    assert_rejected(make_token(key=other))
    assert_rejected(make_token(key=other, kid="unknown"))


def test_tampered_or_unsigned_token_is_rejected(make_token):
    header, _, signature = make_token("user_1").split(".")
    payload = make_token("user_admin").split(".")[1]
    assert_rejected(f"{header}.{payload}.{signature}")
    claims = {"sub": "user_admin", "exp": int(time.time()) + 60}
    assert_rejected(jwt.encode(claims, None, algorithm="none", headers={"kid": "key_1"}))
    assert_rejected(jwt.encode(claims, "x" * 32, algorithm="HS256", headers={"kid": "key_1"}))
    assert_rejected("garbage")


# --- require_user ---------------------------------------------------------------------------------
@pytest.fixture
def whoami():
    app = FastAPI()

    @app.get("/me")
    def me(user=Depends(clerk_auth.require_user)):
        return {"user_id": user["user_id"], "session_id": user["session_id"]}

    return TestClient(app)


def test_user_is_read_from_header_or_cookie(whoami, make_token):
    expected = {"user_id": "user_1", "session_id": "sess_1"}
    token = make_token("user_1")
    assert whoami.get("/me", headers={"Authorization": f"bearer {token}"}).json() == expected
    assert whoami.get("/me", headers={"Cookie": f"__session={token}"}).json() == expected


def test_missing_or_bad_session_is_401(whoami, jwks):
    assert whoami.get("/me").status_code == 401
    assert whoami.get("/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


# --- Config endpoint ------------------------------------------------------------------------------
@pytest.mark.parametrize("publishable, secret, proxy, expected", [
    ("pk_test_a", "sk", "", {"enabled": True, "publishable_key": "pk_test_a", "proxy_url": ""}),
    ("pk_live_a", "sk", "true", {"enabled": True, "publishable_key": "pk_live_a", "proxy_url": "/api/__clerk"}),
    ("pk_live_a", "sk", "", {"enabled": True, "publishable_key": "pk_live_a", "proxy_url": ""}),
    ("pk_test_a", "", "", {"enabled": False, "publishable_key": "pk_test_a", "proxy_url": ""}),
    ("", "", "", {"enabled": False, "publishable_key": "", "proxy_url": ""}),
], ids=["test-key", "live-with-proxy", "live-without-proxy", "no-secret", "unconfigured"])
def test_clerk_config(client, monkeypatch, publishable, secret, proxy, expected):
    monkeypatch.setenv("CLERK_PUBLISHABLE_KEY", publishable)
    monkeypatch.setenv("CLERK_SECRET_KEY", secret)
    monkeypatch.setenv("CLERK_PROXY", proxy)
    assert client.get("/api/clerk/config").json() == expected


# --- Proxy ----------------------------------------------------------------------------------------
@pytest.fixture
def upstream(monkeypatch):
    """Clerk's Frontend API. `failures` holds exceptions to raise before answering."""
    fake = SimpleNamespace(calls=[], failures=[])

    def request(method, url, **kwargs):
        fake.calls.append((method, url, kwargs))
        if fake.failures:
            raise fake.failures.pop(0)
        headers = HTTPHeaderDict([("Set-Cookie", "a=1"), ("Set-Cookie", "b=2"), ("X-Clerk", "yes"),
                                  ("Content-Encoding", "gzip"), ("Transfer-Encoding", "chunked")])
        return SimpleNamespace(content=b'{"ok":1}', status_code=201, raw=SimpleNamespace(headers=headers))

    monkeypatch.setattr(clerk_auth._http, "request", request)
    monkeypatch.setattr(clerk_auth.requests, "request", request)
    return fake


@pytest.fixture
def proxy_enabled(monkeypatch):
    monkeypatch.setenv("CLERK_PUBLISHABLE_KEY", "pk_live_a")
    monkeypatch.setenv("CLERK_PROXY", "true")


@pytest.mark.parametrize("key, flag", [("pk_live_a", ""), ("pk_live_a", "false"), ("pk_test_a", "true")])
def test_proxy_is_off_unless_opted_in_for_production(client, upstream, monkeypatch, key, flag):
    monkeypatch.setenv("CLERK_PUBLISHABLE_KEY", key)
    monkeypatch.setenv("CLERK_PROXY", flag)
    assert client.get("/api/__clerk/v1/client").status_code == 404
    assert upstream.calls == []


def test_proxy_relays_request_and_response(client, upstream, proxy_enabled):
    response = client.post("/api/__clerk/v1/client?a=1&a=2", content=b"body", headers={
        "X-Forwarded-Host": "sarushatech.com", "X-Forwarded-For": "203.0.113.9, 10.0.0.1", "Cookie": "c=1"})

    [(method, url, sent)] = upstream.calls
    assert (method, url) == ("POST", "https://frontend-api.clerk.dev/v1/client")
    assert (sent["params"], sent["data"]) == ([("a", "1"), ("a", "2")], b"body")
    # Header names are case-insensitive, and a name sent twice in different case would be ambiguous.
    names = [name.lower() for name in sent["headers"]]
    headers = {name.lower(): value for name, value in sent["headers"].items()}
    assert headers["clerk-proxy-url"] == "https://sarushatech.com/api/__clerk"
    assert headers["clerk-secret-key"] == "sk_test_dummy"
    assert headers["x-forwarded-for"] == "203.0.113.9"
    assert headers["cookie"] == "c=1"
    assert "host" not in names

    assert (response.status_code, response.content) == (201, b'{"ok":1}')
    assert response.headers.get_list("set-cookie") == ["a=1", "b=2"]
    assert response.headers["x-clerk"] == "yes"
    assert "content-encoding" not in response.headers
    assert "sk_test_dummy" not in str(response.headers)


def test_proxy_retries_a_dropped_connection_once(client, upstream, proxy_enabled):
    upstream.failures = [requests.ConnectionError()]
    assert client.post("/api/__clerk/v1/client").status_code == 201
    assert len(upstream.calls) == 2


@pytest.mark.parametrize("failures", [[requests.ConnectionError(), requests.ConnectionError()], [requests.Timeout()]],
                         ids=["dropped-twice", "timeout"])
def test_proxy_failure_is_502(client, upstream, proxy_enabled, failures):
    upstream.failures = list(failures)
    assert client.get("/api/__clerk/v1/client").status_code == 502
