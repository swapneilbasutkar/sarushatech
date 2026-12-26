# Sarusha Technologies website

Marketing site + catalog + quote capture + AI chat for an IT reseller in Secunderabad. Admin area for quotes, catalog, product media and chat insights. Formerly built on Emergent; now self-hosted, so never reintroduce Emergent packages, URLs or keys.

## Layout
- `backend/` FastAPI + Motor (MongoDB). Nearly all routes live in `server.py` under `/api`.
  - `ai_chat.py` Anthropic streaming chat (SSE `data: {delta|error|done}`); system prompt built live from the DB catalog.
  - `emailer.py` Resend. Every email passes `email_guard._assert_safe_email` (https-only links, no forms or credential asks).
  - `storage.py` S3-compatible (R2/S3). Files are private and served only via `/api/media/{path}` when recorded in `db.files`.
  - `clerk_auth.py` Clerk JWT verification (`require_user`); `/api/__clerk` proxy only when `CLERK_PROXY=true` and `pk_live_`.
  - Admin = `require_admin` in `server.py`: Clerk user whose verified primary email is in `ADMIN_EMAIL`.
  - `catalog_seed.py` seeds `categories` only when the collection is empty.
- `frontend/` CRA 5 + craco, React 19, react-router 7, Tailwind, shadcn (`src/components/ui/` is vendored, leave it alone). `@/` = `src/`.
  - `lib/api.js` axios client + helpers; `context/SiteContext.jsx` loads the catalog and owns the quote dialog.
  - `components/chat/chatEngine.js` quick replies answer locally; typed questions stream from `/api/chat`.
  - Contact details and brand lists live in `src/data/site.js` (backend copies: `ai_chat.CONTACT_BLOCK`, `server._thanks_html`).
- Ignore Emergent leftovers unless asked: `test_result.md`, `tests/`, `test_reports/`, `plan/`, `src/constants/testIds/`.

## Commands
- Backend (from `backend/`; keep the venv outside OneDrive, e.g. `C:\venvs\sarusha`):
  `python -m pip install -r requirements-dev.txt`, `python -m uvicorn server:app --reload --port 8000`, `python -m pytest`
- Frontend (from `frontend/`; Yarn 1, use `npx yarn@1.22.22` if yarn is not installed):
  `yarn start` (port 3000), `yarn test:ci`, `yarn build`
- CI: `.github/workflows/tests.yml` runs both suites and the build on PRs and pushes to `main`.

## Config
- `backend/.env` and `frontend/.env` are gitignored and may hold real keys: never print or commit them. Templates: `.env.example`.
- New backend env vars go in `backend/.env.example`. `REACT_APP_BACKEND_URL` is baked in at build time.

## Tests
- Backend: `backend/tests/`. `conftest.py` never loads `.env`, uses in-memory Mongo, and fails any test that opens a network connection. Fake only external boundaries (`claude`, `web`, `s3`, `jwks`/`make_token` fixtures). Do not change `addopts` in `pytest.ini`.
- Frontend: `*.test.js(x)` next to the source; shared fixtures and mocks in `src/testUtils.jsx`. `setupTests.js` blocks unmocked fetch/axios. Test what users see (roles, text, existing `data-testid`), no snapshots.
- Known bugs are encoded as `xfail(strict=True)` (backend) or `test.skip` in a "known bugs" block (frontend). When fixing one, remove the marker so the test runs.
- Bug fix = failing test first. Add or update tests with every change and run the suite before finishing.

## Conventions
- Keep the existing compact style: small modules, no new frameworks or state libraries.
- Escape all user input in email HTML (`html.escape`). Never echo visitor free text in the visitor's thank-you email.
- Customer-facing errors end with a phone number fallback (`+91 93910 75707`), never raw exception text.
- Chat model: `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). Keep the safety fallback (`fallbacks="default"`) and low effort for chat.
