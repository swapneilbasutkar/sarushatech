"""Shared fixtures. Nothing here may reach a real service: backend/.env is never loaded, MongoDB is
in-memory, and any attempt to open a network connection fails the test that made it.

Only external boundaries are faked: Anthropic's HTTP API, Resend and Clerk (httpx), Clerk's JWKS, and S3."""

import io
import json
import os
import socket
import sys
import threading
import time
import urllib.request

# --- Before importing the app -------------------------------------------------------------------
# load_dotenv() runs when server.py is imported; disable it so real keys never enter the process.
import dotenv

SAFE_ENV = {
    "MONGO_URL": "mongodb://mongo.invalid:27017",
    "DB_NAME": "sarusha_test",
    "CORS_ORIGINS": "https://site.test",
    "QUOTE_INBOX": "inbox@sarusha.test",
    "ANTHROPIC_API_KEY": "test-anthropic-key",
    "ANTHROPIC_MODEL": "test-model",
    "RESEND_API_KEY": "test-resend-key",
    "EMAIL_FROM": "Sarusha <quotes@sarusha.test>",
    "S3_BUCKET": "test-bucket",
    "S3_ACCESS_KEY_ID": "test-s3-id",
    "S3_SECRET_ACCESS_KEY": "test-s3-secret",
    "S3_ENDPOINT_URL": "https://s3.invalid",
    "S3_REGION": "auto",
    "CLERK_PUBLISHABLE_KEY": "pk_test_dummy",
    "CLERK_SECRET_KEY": "sk_test_dummy",
    "CLERK_PROXY": "",
    "ADMIN_EMAIL": "boss@sarusha.test",
}
for _name in [n for n in os.environ if n.startswith(("ANTHROPIC_", "CLERK_", "S3_", "AWS_", "RESEND_"))]:
    del os.environ[_name]
os.environ.update(SAFE_ENV)
dotenv.load_dotenv = lambda *a, **k: False

import server  # noqa: E402

# When pytest starts in the repo root, server.py imports its modules as backend.*; use those same objects.
for _name in ("ai_chat", "catalog_seed", "clerk_auth", "email_guard", "emailer", "storage"):
    if f"backend.{_name}" in sys.modules:
        sys.modules[_name] = sys.modules[f"backend.{_name}"]

import ai_chat  # noqa: E402
import anthropic  # noqa: E402
import clerk_auth  # noqa: E402
import httpx  # noqa: E402
import httpx2  # noqa: E402  (the HTTP library inside the Anthropic SDK and Starlette's TestClient)
import jwt  # noqa: E402
import mongomock  # noqa: E402
import pytest  # noqa: E402
import storage  # noqa: E402
from botocore.exceptions import ClientError  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import rsa  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from mongomock_motor import AsyncCursor, AsyncMongoMockClient  # noqa: E402

ADMIN_EMAIL = SAFE_ENV["ADMIN_EMAIL"]


# --- Isolation ----------------------------------------------------------------------------------
@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    """Refuse every outgoing connection and DNS lookup, including to localhost.

    asyncio builds its event-loop wake-up pair with socket.socketpair(), which on Windows connects over
    loopback; only connections made inside that call are let through. App code often catches exceptions,
    so attempts are recorded and reported at teardown rather than relying on the raised error."""
    attempts = []
    inside_socketpair = threading.local()
    real_connect, real_pair = socket.socket.connect, socket.socketpair

    def socketpair(*args, **kwargs):
        inside_socketpair.active = True
        try:
            return real_pair(*args, **kwargs)
        finally:
            inside_socketpair.active = False

    def connect(self, address):
        if getattr(inside_socketpair, "active", False):
            return real_connect(self, address)
        attempts.append(address)
        raise OSError(f"Network access is blocked in tests: {address}")

    def getaddrinfo(host, *args, **kwargs):
        attempts.append(host)
        raise socket.gaierror(f"DNS lookup is blocked in tests: {host}")

    monkeypatch.setattr(socket, "socketpair", socketpair)
    monkeypatch.setattr(socket.socket, "connect", connect)
    monkeypatch.setattr(socket.socket, "connect_ex", connect)
    monkeypatch.setattr(socket, "getaddrinfo", getaddrinfo)
    yield
    assert not attempts, f"Test tried to reach the network: {attempts}"


@pytest.fixture(autouse=True)
def fresh_state(monkeypatch):
    """Reset environment and module-level caches so tests cannot affect each other."""
    for name, value in SAFE_ENV.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setattr(ai_chat, "_client", None)

    def clear():
        for cache in (server._rate, server._chat_rate, server._admin_cache):
            cache.clear()
        clerk_auth._jwks_client.cache_clear()
        storage._s3.cache_clear()

    clear()
    yield
    clear()


@pytest.fixture(autouse=True)
def mongo(monkeypatch):
    """The in-memory database behind server.db, as a synchronous handle for arranging and asserting."""
    backing = mongomock.MongoClient()
    fake = AsyncMongoMockClient(mock_mongo_client=backing)

    async def to_list(cursor, length=None):  # mongomock-motor ignores the length that Motor honours
        docs = []
        async for doc in cursor:
            docs.append(doc)
            if len(docs) == length:
                break
        return docs

    monkeypatch.setattr(AsyncCursor, "to_list", to_list)
    monkeypatch.setattr(server, "client", fake)
    monkeypatch.setattr(server, "db", fake["sarusha_test"])
    return backing["sarusha_test"]


@pytest.fixture
def client():
    """HTTP client for the app. Startup hooks do not run (see test_catalog.py for those)."""
    return TestClient(server.app)


# --- Resend and Clerk's backend API (both called through httpx.AsyncClient) ----------------------
class FakeWeb:
    def __init__(self):
        self.emails = []  # every request made to Resend, as {"headers", "body"}
        self.email_reply = lambda body: httpx.Response(200, json={"id": "email_1"})
        self.clerk_users = {}
        self.clerk_calls = []

    def add_user(self, user_id, email, verification={"status": "verified"}):
        self.clerk_users[user_id] = {
            "primary_email_address_id": "idn_1",
            "email_addresses": [{"id": "idn_1", "email_address": email, "verification": verification}],
        }

    def email_to(self, address):
        [match] = [e for e in self.emails if e["body"]["to"] == [address]]
        return match

    def handle(self, request):
        if str(request.url) == "https://api.resend.com/emails":
            body = json.loads(request.content)
            self.emails.append({"headers": request.headers, "body": body})
            return self.email_reply(body)
        if request.url.host == "api.clerk.com" and request.url.path.startswith("/v1/users/"):
            self.clerk_calls.append(request)
            user = self.clerk_users.get(request.url.path.rsplit("/", 1)[-1])
            return httpx.Response(200, json=user) if user else httpx.Response(404, json={})
        raise AssertionError(f"Unexpected request: {request.method} {request.url}")


@pytest.fixture
def web(monkeypatch):
    fake = FakeWeb()

    class OfflineAsyncClient(httpx.AsyncClient):
        def __init__(self, **kwargs):
            super().__init__(**kwargs, transport=httpx.MockTransport(fake.handle))

    monkeypatch.setattr(httpx, "AsyncClient", OfflineAsyncClient)
    return fake


# --- Clerk sessions: real RS256 tokens checked against a locally served JWKS ----------------------
@pytest.fixture(scope="session")
def rsa_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def jwks(monkeypatch, rsa_key):
    """Serve the public half of rsa_key as Clerk's JWKS; returns the list of requests made for it."""
    requests_made = []
    jwk = {**json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(rsa_key.public_key())), "kid": "key_1", "use": "sig",
           "alg": "RS256"}

    def open_url(self, request, *args, **kwargs):
        requests_made.append(request)
        return io.BytesIO(json.dumps({"keys": [jwk]}).encode())

    monkeypatch.setattr(urllib.request.OpenerDirector, "open", open_url)
    return requests_made


@pytest.fixture
def make_token(jwks, rsa_key):
    def make(user_id="user_admin", *, key=rsa_key, expires_in=60, kid="key_1"):
        now = int(time.time())
        claims = {"sub": user_id, "sid": "sess_1", "iat": now - 120, "exp": now + expires_in}
        return jwt.encode(claims, key, algorithm="RS256", headers={"kid": kid})
    return make


@pytest.fixture
def admin(client, web, make_token):
    """The HTTP client, signed in as the configured admin."""
    web.add_user("user_admin", ADMIN_EMAIL)
    client.headers["Authorization"] = f"Bearer {make_token('user_admin')}"
    return client


# --- S3 -----------------------------------------------------------------------------------------
class FakeS3:
    def __init__(self):
        self.objects = {}
        self.calls = []
        self.fail = False

    def _record(self, operation):
        self.calls.append(operation)
        if self.fail:
            raise ClientError({"Error": {"Code": "SlowDown", "Message": "try later"}}, operation)

    def put_object(self, *, Bucket, Key, Body, ContentType):
        self._record("PutObject")
        self.objects[Bucket, Key] = {"Body": Body, "ContentType": ContentType}

    def get_object(self, *, Bucket, Key):
        self._record("GetObject")
        if (Bucket, Key) not in self.objects:
            raise ClientError({"Error": {"Code": "NoSuchKey", "Message": "missing"}}, "GetObject")
        obj = self.objects[Bucket, Key]
        return {**obj, "Body": io.BytesIO(obj["Body"])}


@pytest.fixture
def s3(monkeypatch):
    fake = FakeS3()

    def make_client(service, **options):
        assert service == "s3"
        fake.options = options
        return fake

    monkeypatch.setattr(storage.boto3, "client", make_client)
    return fake


# --- Anthropic: the real SDK talking to a fake HTTP server ---------------------------------------
class FakeClaude:
    """Answers the Messages API. Set `chunks`, `stop_reason`, `breaks_off` or `http_status` before a chat."""

    def __init__(self):
        self.requests = []
        self.headers = []
        self.chunks = ["Hello", " there"]
        self.stop_reason = "end_turn"
        self.breaks_off = False  # send an API error event after the chunks
        self.http_status = 200

    def _events(self):
        yield {"type": "message_start", "message": {
            "id": "msg_1", "type": "message", "role": "assistant", "model": "test-model", "content": [],
            "stop_reason": None, "stop_sequence": None, "usage": {"input_tokens": 1, "output_tokens": 1}}}
        if self.chunks:
            yield {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}
            for text in self.chunks:
                yield {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": text}}
        if self.breaks_off:
            yield {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}
            return
        if self.chunks:
            yield {"type": "content_block_stop", "index": 0}
        yield {"type": "message_delta", "delta": {"stop_reason": self.stop_reason, "stop_sequence": None},
               "usage": {"output_tokens": 5}}
        yield {"type": "message_stop"}

    def handle(self, request):
        assert request.url.path == "/v1/messages"
        self.requests.append(json.loads(request.content))
        self.headers.append(request.headers)
        if self.http_status != 200:
            return httpx2.Response(self.http_status, json={"type": "error", "error": {
                "type": "authentication_error", "message": "secret upstream detail"}})
        body = "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in self._events())
        return httpx2.Response(200, headers={"content-type": "text/event-stream"}, content=body.encode())


@pytest.fixture
def claude(monkeypatch):
    fake = FakeClaude()
    monkeypatch.setattr(ai_chat, "_client", anthropic.AsyncAnthropic(
        api_key="test", max_retries=0,
        http_client=httpx2.AsyncClient(transport=httpx2.MockTransport(fake.handle))))
    return fake
