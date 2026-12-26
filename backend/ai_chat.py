import json
import logging
import os
from datetime import datetime, timezone

import anthropic

logger = logging.getLogger(__name__)

# Reads ANTHROPIC_API_KEY from the environment.
_client: anthropic.AsyncAnthropic | None = None
CHAT_MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-5-5")


def _anthropic() -> anthropic.AsyncAnthropic:
    global _client
    if _client is None:
        _client = anthropic.AsyncAnthropic()
    return _client


CONTACT_BLOCK = """Contact: Mobile/WhatsApp +91 93910 75707, Office +91 40 6614 7707, Email sarvesh@sarushatech.com.
Store & showroom: #1 SR Arcade, Besides Bank of Baroda, Parklane, Secunderabad, Hyderabad – 500003 (walk in for live demos).
Why Sarusha: authorized reseller (Microsoft, Sophos, SonicWall, Synology, Cisco), pan-India insured delivery for bulk orders,
direct support from the director (no call queue), end-to-end security (NGFW, endpoint, email, backup), installation, configuration and AMC."""

UNAVAILABLE = "The assistant is unavailable right now. Please call +91 93910 75707."


def build_system_prompt(categories: list[dict]) -> str:
    lines = []
    for c in categories:
        models = "; ".join(f"{m.get('brand', '')} {m.get('name', '')} ({m.get('highlights', '')})".strip()
                           for m in c.get("models", []))
        lines.append(f"- {c['name']}: {c.get('description', '')} Brands: {', '.join(c.get('brands', []))}. "
                     f"Services: {', '.join(c.get('delivers', []))}. Example models: {models}")
    catalog = "\n".join(lines)
    return f"""You are the website assistant for Sarusha Technologies, an enterprise IT products reseller in Secunderabad, Hyderabad, India.
Answer only from the information below. Be warm, brief and practical: 2-5 short sentences or a short list, plain text only (no markdown, no asterisks, no headings).
Never state prices, stock levels, delivery dates or discounts. For pricing or availability, say the team will send a quote and suggest tapping "Get a quote" or calling/WhatsApp +91 93910 75707.
If a product or brand is not listed, say Sarusha can usually source enterprise IT products on request and suggest a quote. Do not invent models, specs, certifications or offers.
If asked something unrelated to IT products or Sarusha, politely steer back.
When helping choose products, ask one short question about their needs (users, sites, budget range, use case) if useful.

PRODUCT CATALOG:
{catalog}

{CONTACT_BLOCK}"""


def _clean_history(history: list[dict]) -> list[dict]:
    """Keep non-empty user/assistant turns; the API requires the first message to be from the user."""
    msgs = [{"role": h["role"], "content": h["content"]} for h in history
            if h.get("role") in ("user", "assistant") and (h.get("content") or "").strip()]
    while msgs and msgs[0]["role"] != "user":
        msgs.pop(0)
    return msgs


async def stream_reply(db, session_id: str, message: str):
    categories = await db.categories.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    history = await db.chat_messages.find({"session_id": session_id}, {"_id": 0, "role": 1, "content": 1}) \
        .sort("created_at", -1).to_list(20)
    history.reverse()
    now = datetime.now(timezone.utc).isoformat()
    await db.chat_messages.insert_one({"session_id": session_id, "role": "user", "content": message, "created_at": now})
    messages = [*_clean_history(history), {"role": "user", "content": message}]

    reply = []
    try:
        async with _anthropic().beta.messages.stream(
            model=CHAT_MODEL,
            max_tokens=2048,
            system=build_system_prompt(categories),
            messages=messages,
            output_config={"effort": "low"},  # short customer-chat replies; keeps latency low
            cache_control={"type": "ephemeral"},  # the catalog prompt is identical across visitors
            # On a safety decline, the API retries on a fallback model inside the same call.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        ) as stream:
            async for text in stream.text_stream:
                reply.append(text)
                yield f"data: {json.dumps({'delta': text})}\n\n"
            final = await stream.get_final_message()
        if final.stop_reason == "refusal" and not reply:
            yield f"data: {json.dumps({'error': UNAVAILABLE})}\n\n"
            return
    except Exception as exc:  # API errors, and a missing ANTHROPIC_API_KEY
        logger.error("Chat stream failed: %s", exc)
        yield f"data: {json.dumps({'error': UNAVAILABLE})}\n\n"
        return
    await db.chat_messages.insert_one({"session_id": session_id, "role": "assistant", "content": "".join(reply),
                                       "created_at": datetime.now(timezone.utc).isoformat()})
    yield f"data: {json.dumps({'done': True, 'session_id': session_id})}\n\n"
