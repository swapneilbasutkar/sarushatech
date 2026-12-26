# Sarusha Technologies website

React frontend (`frontend/`, CRACO + Tailwind) and FastAPI backend (`backend/`) on MongoDB.

| Feature | Service | Env vars (`backend/.env`) |
|---|---|---|
| AI chat assistant | Anthropic API (Claude Sonnet 5.5) | `ANTHROPIC_API_KEY` |
| Quote alerts + thank-you emails | Resend | `RESEND_API_KEY`, `EMAIL_FROM`, `QUOTE_INBOX` |
| Product photos / spec PDFs | Any S3-compatible bucket (Cloudflare R2, AWS S3, B2) | `S3_*` |
| Admin sign-in | Clerk | `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` |
| Admin access | allow-list | `ADMIN_EMAIL` (comma-separated) |

## Run locally

Prerequisites: Python 3.10+, Node 18+, Yarn 1 (`npx yarn@1.22.22` works), MongoDB on `localhost:27017`
(or `docker run -d -p 27017:27017 mongo`).

```powershell
# Backend: http://localhost:8000
cd backend
copy .env.example .env        # then fill in the keys
python -m venv C:\venvs\sarusha     # keep the venv outside OneDrive
C:\venvs\sarusha\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn server:app --reload --port 8000

# Frontend: http://localhost:3000
cd frontend
copy .env.example .env        # REACT_APP_BACKEND_URL=http://localhost:8000
yarn install
yarn start
```

The site and catalog work with only MongoDB; each feature above turns on when its keys are set.

## Tests

Both suites run offline: no MongoDB, API keys or `.env` files are needed.

```powershell
# Backend
cd backend
C:\venvs\sarusha\Scripts\python.exe -m pip install -r requirements-dev.txt   # once
C:\venvs\sarusha\Scripts\python.exe -m pytest

# Frontend
cd frontend
yarn test       # watch mode while you work
yarn test:ci    # one full run
```

When you change code, add or update a test next to it (`backend/tests/`, or `*.test.jsx` beside the component), and run
the suite before you commit. For a bug fix, first write a test that fails because of the bug. GitHub Actions
(`.github/workflows/tests.yml`) runs both suites and the frontend build on every pull request and every push to `main`.

## Getting the keys

- **Anthropic:** https://console.anthropic.com → API Keys. Add credits under Billing.
- **Resend:** https://resend.com → API Keys. Under Domains, add `sarushatech.com` and create the DNS records it lists.
  Until the domain is verified, use `EMAIL_FROM="Sarusha Technologies <onboarding@resend.dev>"`, which only delivers to your own Resend account email.
- **Cloudflare R2:** dashboard → R2 → create a bucket → Manage API tokens → create a token with Object Read & Write.
  Set `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_ENDPOINT_URL=https://<account-id>.r2.cloudflarestorage.com`, `S3_REGION=auto`.
  The bucket stays private. Files are served through `/api/media/...`.
- **Clerk:** https://dashboard.clerk.com → create an application → API Keys. Sign in at `/sign-in` with an email listed in `ADMIN_EMAIL`.
  For production, create a production instance and add the DNS records Clerk lists for your domain.

## Hosting

- **Database:** MongoDB Atlas (free tier is fine). Put its connection string in `MONGO_URL`.
- **Backend:** any Python host (Render, Railway, Fly.io, a VPS). Start command `uvicorn server:app --host 0.0.0.0 --port $PORT`, root `backend/`.
  Set every variable from `backend/.env.example` in the host's environment settings, with `CORS_ORIGINS` set to your site's URL(s).
- **Frontend:** `yarn build` in `frontend/` and serve `build/` as a static site (Netlify, Vercel, Cloudflare Pages).
  Set `REACT_APP_BACKEND_URL` to the backend's public URL **at build time**, and add a SPA fallback (all routes → `index.html`).
