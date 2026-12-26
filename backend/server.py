import asyncio
import logging
import os
import time
import uuid
from contextlib import suppress
from datetime import datetime, timezone
from html import escape
from pathlib import Path
from typing import List, Literal, Optional

import httpx
from dotenv import load_dotenv
import re
from collections import Counter

from fastapi import APIRouter, BackgroundTasks, Depends, FastAPI, File, HTTPException, Request, Response, UploadFile
from fastapi.responses import StreamingResponse
from starlette.concurrency import run_in_threadpool
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.clerk_auth import clerk_router, require_user
    from backend.emailer import send_email
    from backend.catalog_seed import CATEGORIES
    from backend.ai_chat import stream_reply
    from backend.storage import APP_NAME, StorageError, get_object, put_object
except ModuleNotFoundError:
    from clerk_auth import clerk_router, require_user
    from emailer import send_email
    from catalog_seed import CATEGORIES
    from ai_chat import stream_reply
    from storage import APP_NAME, StorageError, get_object, put_object

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
logger = logging.getLogger(__name__)
QUOTE_INBOX = os.environ.get("QUOTE_INBOX") or "sarvesh@sarushatech.com"

INDEXES: dict[str, list[IndexModel]] = {
    "quotes": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
    ],
    "chat_messages": [
        IndexModel([("session_id", ASCENDING), ("created_at", DESCENDING)], name="session_created"),
    ],
    "categories": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("order", ASCENDING)], name="order"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


async def seed_catalog() -> None:
    if await db.categories.count_documents({}) == 0:
        await db.categories.insert_many([{**c, "order": i} for i, c in enumerate(CATEGORIES)])


app = FastAPI()
api_router = APIRouter(prefix="/api")


class Model(BaseModel):
    brand: str = ""
    name: str
    highlights: str = ""
    specs: List[str] = []
    photo: str = ""
    spec_pdf: str = ""
    spec_name: str = ""


def model_slug(m) -> str:
    brand, name = (m.get("brand", ""), m.get("name", "")) if isinstance(m, dict) else (m.brand, m.name)
    return re.sub(r"[^a-z0-9]+", "-", f"{brand} {name}".lower()).strip("-")


class Category(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    short: str = ""
    description: str = ""
    brands: List[str] = []
    delivers: List[str] = []
    image: str = ""
    models: List[Model] = []
    order: int = 0


class CategoryUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    short: str = Field("", max_length=160)
    description: str = Field("", max_length=600)
    brands: List[str] = []
    delivers: List[str] = []
    models: List[Model] = []


class QuoteIn(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    company: str = Field("", max_length=120)
    phone: str = Field(min_length=7, max_length=20)
    email: EmailStr
    category: str = Field("", max_length=80)
    product: str = Field("", max_length=160)
    quantity: str = Field("", max_length=40)
    message: str = Field("", max_length=2000)
    source: Literal["form", "chat"] = "form"
    chat_session_id: str = Field("", max_length=64)


class Quote(QuoteIn):
    model_config = ConfigDict(extra="ignore")
    chat_transcript: List[dict] = []
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    status: Literal["New", "Contacted", "Closed"] = "New"
    email_status: str = "pending"
    thanks_status: str = "pending"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ChatIn(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)
    message: str = Field(min_length=1, max_length=1000)


class SpecsIn(BaseModel):
    specs: List[str] = []


class StatusIn(BaseModel):
    status: Literal["New", "Contacted", "Closed"]


_rate: dict[str, list[float]] = {}


def _rate_limit(ip: str, limit: int = 5, window: int = 600) -> None:
    now = time.time()
    hits = [t for t in _rate.get(ip, []) if now - t < window]
    if len(hits) >= limit:
        raise HTTPException(429, "Too many requests. Please call us at +91 93910 75707.")
    _rate[ip] = hits + [now]


def _ip(request: Request) -> str:
    return (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "")).split(",")[0].strip()


_admin_cache: dict[str, str] = {}


async def _user_email(user_id: str) -> str:
    if user_id in _admin_cache:
        return _admin_cache[user_id]
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.get(f"https://api.clerk.com/v1/users/{user_id}",
                        headers={"Authorization": f"Bearer {os.environ.get('CLERK_SECRET_KEY', '')}"})
    if r.status_code != 200:
        raise HTTPException(401, "Could not verify user")
    data = r.json()
    primary = data.get("primary_email_address_id")
    email = next((e["email_address"] for e in data.get("email_addresses", [])
                  if e.get("id") == primary and e.get("verification", {}).get("status") == "verified"), "")
    _admin_cache[user_id] = email.lower()
    return _admin_cache[user_id]


def _admin_emails() -> set[str]:
    return {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}


async def require_admin(user: dict = Depends(require_user)) -> dict:
    email = await _user_email(user["user_id"])
    if email not in _admin_emails():
        raise HTTPException(403, "This account does not have admin access")
    return {**user, "email": email}


def _quote_html(q: Quote) -> str:
    rows = [("Name", q.name), ("Company", q.company or "—"), ("Phone", q.phone), ("Email", q.email),
            ("Category", q.category or "—"), ("Product", q.product or "—"), ("Quantity", q.quantity or "—"),
            ("Came from", "Chat assistant" if q.source == "chat" else "Quote form")]
    body = "".join(f'<tr><td style="padding:6px 12px;color:#64748b;width:120px">{escape(k)}</td>'
                   f'<td style="padding:6px 12px;color:#0f172a">{escape(v)}</td></tr>' for k, v in rows)
    msg = escape(q.message or "—").replace("\n", "<br>")
    transcript = "".join(
        f'<p style="margin:4px 0"><strong>{"Visitor" if t.get("role") == "user" else "Assistant"}:</strong> '
        f'{escape(t.get("content", "")[:600])}</p>' for t in q.chat_transcript)
    transcript = (f'<tr><td style="padding:12px;background:#f5f5f2"><strong>Chat conversation</strong>{transcript}</td></tr>'
                  if transcript else "")
    return (f'<table role="presentation" width="100%" style="font-family:Arial,sans-serif;font-size:14px">'
            f'<tr><td style="padding:20px 12px"><h2 style="margin:0 0 4px;color:#0f172a">New quote request</h2>'
            f'<p style="margin:0;color:#64748b">Submitted on the Sarusha Technologies website.</p></td></tr>'
            f'<tr><td><table role="presentation" width="100%">{body}</table></td></tr>'
            f'<tr><td style="padding:12px"><strong>Message</strong><p style="color:#0f172a">{msg}</p></td></tr>{transcript}'
            f'<tr><td style="padding:12px"><a href="mailto:{escape(q.email)}" style="background:#e63946;color:#fff;'
            f'padding:10px 16px;text-decoration:none;border-radius:4px">Reply to {escape(q.name)}</a> '
            f'&nbsp; <a href="tel:{escape(q.phone)}" style="color:#e63946">Call {escape(q.phone)}</a></td></tr>'
            f'<tr><td style="padding:20px 12px;font-size:12px;color:#888">Sent by Sarusha Technologies website.</td></tr></table>')


def _thanks_html(first: str, category: str) -> str:
    greet = f"Hi {escape(first)}," if first else "Hello,"
    about = f" for <strong>{escape(category)}</strong>" if category else ""
    return (f'<table role="presentation" width="100%" style="font-family:Arial,sans-serif;font-size:15px;color:#0f172a">'
            f'<tr><td style="padding:24px 16px 8px"><h2 style="margin:0">Thank you for your quote request</h2></td></tr>'
            f'<tr><td style="padding:8px 16px"><p>{greet}</p><p>We have received your request{about}. '
            f'Our team will reply with the right products, pricing and timelines, usually within one working day.</p>'
            f'<p>Need it sooner? Call or WhatsApp us on <a href="tel:+919391075707" style="color:#e63946">+91 93910 75707</a> '
            f'or simply reply to this email.</p>'
            f'<p style="margin-top:20px">Regards,<br>Sarvesh<br>Sarusha Technologies</p></td></tr>'
            f'<tr><td style="padding:16px;font-size:12px;color:#888">Sarusha Technologies, #1 SR Arcade, Parklane, '
            f'Secunderabad, Hyderabad – 500003. You received this because you requested a quote on our website.</td></tr></table>')


async def _notify(q: Quote) -> None:
    status, thanks = "sent", "sent"
    try:
        await send_email(to=[QUOTE_INBOX], subject=f"New quote request: {q.product or q.category or 'General'} — {q.name}",
                         html=_quote_html(q), idempotency_key=f"quote-{q.id}")
    except Exception as exc:
        logger.warning("Quote email failed for %s: %s", q.id, exc)
        status = "failed"
    first = q.name.split()[0] if re.fullmatch(r"[A-Za-z .'-]{2,40}", q.name) else ""
    known = await db.categories.find_one({"name": q.category}, {"_id": 0, "name": 1}) if q.category else None
    try:
        await send_email(to=[q.email], subject="We've received your quote request — Sarusha Technologies",
                         html=_thanks_html(first, known["name"] if known else ""),
                         idempotency_key=f"thanks-{q.id}", reply_to=QUOTE_INBOX)
    except Exception as exc:
        logger.warning("Thank-you email failed for %s: %s", q.id, exc)
        thanks = "failed"
    await db.quotes.update_one({"id": q.id}, {"$set": {"email_status": status, "thanks_status": thanks}})


@api_router.get("/")
async def root():
    return {"message": "Sarusha Technologies API"}


@api_router.get("/categories", response_model=List[Category])
async def list_categories():
    docs = await db.categories.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return [Category(**d) for d in docs]


@api_router.post("/quotes")
async def create_quote(data: QuoteIn, request: Request, background: BackgroundTasks):
    _rate_limit(_ip(request))
    q = Quote(**data.model_dump())
    if q.chat_session_id:
        q.chat_transcript = await db.chat_messages.find(
            {"session_id": q.chat_session_id}, {"_id": 0, "role": 1, "content": 1}).sort("created_at", 1).to_list(40)
    await db.quotes.insert_one(q.model_dump())
    background.add_task(_notify, q)
    return {"id": q.id, "status": "received"}


_chat_rate: dict[str, list[float]] = {}


@api_router.post("/chat")
async def chat(body: ChatIn, request: Request):
    ip, now = _ip(request), time.time()
    hits = [t for t in _chat_rate.get(ip, []) if now - t < 600]
    if len(hits) >= 30:
        raise HTTPException(429, "You've sent a lot of messages. Please call or WhatsApp us on +91 93910 75707.")
    _chat_rate[ip] = hits + [now]
    return StreamingResponse(stream_reply(db, body.session_id, body.message.strip()), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@api_router.get("/admin/me")
async def admin_me(admin: dict = Depends(require_admin)):
    return {"is_admin": True, "email": admin["email"]}


@api_router.get("/admin/quotes", response_model=List[Quote])
async def admin_quotes(admin: dict = Depends(require_admin)):
    docs = await db.quotes.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Quote(**d) for d in docs]


@api_router.patch("/admin/quotes/{quote_id}")
async def admin_quote_status(quote_id: str, body: StatusIn, admin: dict = Depends(require_admin)):
    res = await db.quotes.update_one({"id": quote_id}, {"$set": {"status": body.status}})
    if res.matched_count == 0:
        raise HTTPException(404, "Quote not found")
    return {"id": quote_id, "status": body.status}


@api_router.put("/admin/categories/{cat_id}", response_model=Category)
async def admin_update_category(cat_id: str, body: CategoryUpdate, admin: dict = Depends(require_admin)):
    clean = body.model_dump()
    clean["brands"] = [b.strip() for b in clean["brands"] if b.strip()]
    clean["delivers"] = [d.strip() for d in clean["delivers"] if d.strip()]
    existing = await db.categories.find_one({"id": cat_id}, {"_id": 0, "models": 1})
    if not existing:
        raise HTTPException(404, "Category not found")
    old = {model_slug(m): m for m in existing.get("models", [])}
    for m in clean["models"]:
        prev = old.get(model_slug(m), {})
        for k in ("specs", "photo", "spec_pdf", "spec_name"):
            if not m.get(k) and prev.get(k):
                m[k] = prev[k]
    doc = await db.categories.find_one_and_update({"id": cat_id}, {"$set": clean}, projection={"_id": 0},
                                                  return_document=True)
    if not doc:
        raise HTTPException(404, "Category not found")
    return Category(**doc)


MEDIA_TYPES = {"photo": {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"},
               "spec": {"pdf": "application/pdf"}}
MEDIA_MAX = {"photo": 5 * 1024 * 1024, "spec": 15 * 1024 * 1024}


async def _find_model(cat_id: str, slug: str) -> tuple[dict, int]:
    cat = await db.categories.find_one({"id": cat_id}, {"_id": 0})
    if not cat:
        raise HTTPException(404, "Category not found")
    idx = next((i for i, m in enumerate(cat.get("models", [])) if model_slug(m) == slug), -1)
    if idx < 0:
        raise HTTPException(404, "Model not found")
    return cat, idx


@api_router.put("/admin/categories/{cat_id}/models/{slug}/specs")
async def admin_model_specs(cat_id: str, slug: str, body: SpecsIn, admin: dict = Depends(require_admin)):
    _, idx = await _find_model(cat_id, slug)
    specs = [s.strip()[:200] for s in body.specs if s.strip()][:40]
    await db.categories.update_one({"id": cat_id}, {"$set": {f"models.{idx}.specs": specs}})
    return {"specs": specs}


@api_router.post("/admin/categories/{cat_id}/models/{slug}/{kind}")
async def admin_model_upload(cat_id: str, slug: str, kind: Literal["photo", "spec"], file: UploadFile = File(...),
                             admin: dict = Depends(require_admin)):
    _, idx = await _find_model(cat_id, slug)
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else ""
    if ext not in MEDIA_TYPES[kind]:
        raise HTTPException(400, "Photos must be JPG, PNG or WebP" if kind == "photo" else "Spec sheets must be PDF")
    data = await file.read()
    if len(data) > MEDIA_MAX[kind]:
        raise HTTPException(413, f"File is too large (max {MEDIA_MAX[kind] // (1024 * 1024)} MB)")
    path = f"{APP_NAME}/products/{cat_id}/{uuid.uuid4()}.{ext}"
    try:
        result = await run_in_threadpool(put_object, path, data, MEDIA_TYPES[kind][ext])
    except StorageError as exc:
        logger.error("Upload failed for %s: %s", path, exc)
        raise HTTPException(503, "Upload failed, please try again")
    await db.files.insert_one({"id": str(uuid.uuid4()), "storage_path": result["path"], "public": True, "is_deleted": False,
                               "original_filename": file.filename, "content_type": MEDIA_TYPES[kind][ext],
                               "size": result.get("size", len(data)), "owner_id": admin["user_id"],
                               "created_at": datetime.now(timezone.utc).isoformat()})
    fields = {f"models.{idx}.photo": result["path"]} if kind == "photo" else \
        {f"models.{idx}.spec_pdf": result["path"], f"models.{idx}.spec_name": file.filename}
    await db.categories.update_one({"id": cat_id}, {"$set": fields})
    return {"path": result["path"]}


@api_router.get("/media/{path:path}")
async def media(path: str):
    record = await db.files.find_one({"storage_path": path, "public": True, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(404, "File not found")
    try:
        data, _ = await run_in_threadpool(get_object, path)
    except StorageError as exc:
        logger.error("Media read failed for %s: %s", path, exc)
        raise HTTPException(502, "File is temporarily unavailable")
    headers = {"Cache-Control": "public, max-age=86400"}
    if record["content_type"] == "application/pdf":
        name = re.sub(r"[^A-Za-z0-9._ -]", "", record.get("original_filename") or "spec-sheet.pdf") or "spec-sheet.pdf"
        headers["Content-Disposition"] = f'inline; filename="{name}"'
    return Response(content=data, media_type=record["content_type"], headers=headers)


@api_router.get("/admin/chat-insights")
async def chat_insights(admin: dict = Depends(require_admin)):
    msgs = await db.chat_messages.find({"role": "user"}, {"_id": 0, "content": 1, "session_id": 1, "created_at": 1}) \
        .sort("created_at", -1).to_list(5000)
    cats = await db.categories.find({}, {"_id": 0, "name": 1, "brands": 1, "models": 1}).to_list(100)
    topics, brands = Counter(), Counter()
    for m in msgs:
        text = m["content"].lower()
        for c in cats:
            words = [w for w in re.split(r"[\s&/,]+", c["name"].lower()) if len(w) > 3 and w not in ("network", "accessories")]
            if any(w.rstrip("s") in text for w in words) or any(b.lower() in text for b in c.get("brands", [])):
                topics[c["name"]] += 1
            for b in c.get("brands", []):
                if b.lower() in text:
                    brands[b] += 1
    repeated = Counter(re.sub(r"[^\w\s]", "", m["content"].lower()).strip() for m in msgs)
    week_ago = datetime.now(timezone.utc).timestamp() - 7 * 86400
    return {
        "total_questions": len(msgs),
        "conversations": len({m["session_id"] for m in msgs}),
        "last_7_days": sum(1 for m in msgs if datetime.fromisoformat(m["created_at"]).timestamp() >= week_ago),
        "chat_quotes": await db.quotes.count_documents({"source": "chat"}),
        "topics": [{"name": k, "count": v} for k, v in topics.most_common(13)],
        "brands": [{"name": k, "count": v} for k, v in brands.most_common(10)],
        "repeated": [{"question": k, "count": v} for k, v in repeated.most_common(10) if v > 1],
        "recent": [{"question": m["content"], "created_at": m["created_at"]} for m in msgs[:40]],
    }


app.include_router(api_router)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed_catalog()


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
