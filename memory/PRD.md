# Sarusha Technologies — Website Redesign PRD

## Original problem statement
"This is how my current website looks. Can you create a better version of this. It should not look AI, it should have an AI chatbot feature (we will integrate this later) and should be very user friendly. It should tell the user clearly what products are available. Website link: https://www.sarushatech.com/ tech stack use: React, MongoDB, Node, Express"
(Approved plan: React + MongoDB + platform Python/FastAPI backend instead of Node/Express.)

## Architecture
- Frontend: React (CRA/craco), Tailwind, framer-motion, lenis, react-fast-marquee, @clerk/react (admin only)
- Backend: FastAPI (`server.py`), MongoDB collections `categories` (seeded from `catalog_seed.py`) and `quotes`
- Email: Emergent managed email (`emailer.py`, `email_guard.py`) → quote alerts to sarvesh@sarushatech.com
- Auth: Emergent-managed Clerk; admin = ADMIN_EMAIL (verified primary email checked via Clerk API)
- Chat: guided engine `frontend/src/components/chat/chatEngine.js` (`getReply` is the swap point for AI)

## User personas
IT managers, office admins, school/college buyers in Hyderabad; SME owners; Sarusha team (admin).

## Core requirements
Clear product categories/brands/models, quote requests by email, guided chat assistant, admin for quotes + catalog, mobile-friendly, non-template design.

## Implemented (2026-12-19)
- Home: hero (line reveal + tilt image), stats, brand marquee, 13-category bento, brand groups, Why Sarusha, showroom photos (copied from current site), CTA
- Products page: 13 categories with brands, delivers, example models (editable sample content), sticky menu (desktop rail / mobile chips), search, "Ask for a quote" prefill
- Contact page with click-to-call/email/map + quote form; quote dialog site-wide; mobile call/quote bar
- Quote API POST /api/quotes (validated, rate-limited, saved, emailed in background, email_status tracked)
- Chat widget: quick replies, category drill-down, free-text keyword matching, in-chat quote form, call/store links
- Admin (/admin): quote list with New/Contacted/Closed, catalog editor (PUT /api/admin/categories/{id})

## Implemented (2026-12-26)
- AI chat: POST /api/chat (SSE streaming, Claude Sonnet 5.5 via Emergent key, system prompt built live from DB catalog, history in `chat_messages`, 30 msgs/10 min per IP). Quick-reply buttons stay instant/guided.
- Customer thank-you email after quote (reply-to sarvesh@sarushatech.com); admin shows alert + thank-you status
- WhatsApp hand-off button in chat header and "Talk to a person" (wa.me/919391075707, prefilled with visitor's last questions)

## Implemented (2026-12-26, round 3)
- Product detail pages /products/:catId/:slug (photo → uploaded or category fallback, specs, spec PDF download or "request spec sheet", WhatsApp/quote/call, related models)
- Admin Products tab: per-model photo + spec PDF upload (Emergent Object Storage, public via /api/media/{path} only for recorded files) and specs editor; catalog save preserves media
- Chat lead capture: "Send this chat to Sarvesh" → prefilled in-chat form with chat_session_id; transcript stored on quote, included in alert email, viewable in admin; contact details remembered in browser for one-tap repeat
- Admin "Chat insights" tab: totals, top products/brands, repeated questions, latest questions
- WhatsApp in mobile bar and contact page

## Backlog
- P1: Product pages with photos/spec PDFs
- P2: SEO setup, case studies/client logos, WhatsApp hand-off, admin visitor stats

## Next tasks
Connect AI chat; supply official logo if available; confirm example models.
