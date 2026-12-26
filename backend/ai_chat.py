import json
import logging
import os
from datetime import datetime, timezone

from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage

logger = logging.getLogger(__name__)

CONTACT_BLOCK = """Contact: Mobile/WhatsApp +91 93910 75707, Office +91 40 6614 7707, Email sarvesh@sarushatech.com.
Store & showroom: #1 SR Arcade, Besides Bank of Baroda, Parklane, Secunderabad, Hyderabad – 500003 (walk in for live demos).
Why Sarusha: authorized reseller (Microsoft, Sophos, SonicWall, Synology, Cisco), pan-India insured delivery for bulk orders,
direct support from the director (no call queue), end-to-end security (NGFW, endpoint, email, backup), installation, configuration and AMC."""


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


async def stream_reply(db, session_id: str, message: str):
    categories = await db.categories.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    history = await db.chat_messages.find({"session_id": session_id}, {"_id": 0, "role": 1, "content": 1}) \
        .sort("created_at", -1).to_list(20)
    history.reverse()
    now = datetime.now(timezone.utc).isoformat()
    await db.chat_messages.insert_one({"session_id": session_id, "role": "user", "content": message, "created_at": now})
    prompt = build_system_prompt(categories)
    chat = LlmChat(
        api_key=os.environ["EMERGENT_LLM_KEY"], session_id=session_id, system_message=prompt,
        initial_messages=[{"role": "system", "content": prompt}, *history],
    ).with_model("anthropic", "claude-sonnet-5-5")

    reply = []
    try:
        async for ev in chat.stream_message(UserMessage(text=message)):
            if isinstance(ev, TextDelta):
                reply.append(ev.content)
                yield f"data: {json.dumps({'delta': ev.content})}\n\n"
            elif isinstance(ev, StreamDone):
                break
    except Exception as exc:
        logger.error("Chat stream failed: %s", exc)
        yield f"data: {json.dumps({'error': 'The assistant is unavailable right now. Please call +91 93910 75707.'})}\n\n"
        return
    await db.chat_messages.insert_one({"session_id": session_id, "role": "assistant", "content": "".join(reply),
                                       "created_at": datetime.now(timezone.utc).isoformat()})
    yield f"data: {json.dumps({'done': True, 'session_id': session_id})}\n\n"
