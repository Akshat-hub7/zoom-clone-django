# Zoom Clone — Video Conferencing & Meetings

A full-stack Zoom Workplace clone built with **Next.js (App Router)**, **Django**, and **SQLite on Turso**, deployed across **Netlify** (frontend) and **Render** (backend).

## Architecture (MVT)

This project adapts Django's **Model–View–Template (MVT)** pattern to a decoupled modern web stack:

- **Model & View (Django):** Plain Django function views returning `JsonResponse` (no DRF, no FastAPI) backed by Django ORM models (`Meeting`, `Participant`, `ChatMessage`, `Signal`).
- **Template (Next.js):** Next.js App Router client components render the UI and communicate with Django over JSON.
- **First-Party Proxy:** `frontend/next.config.js` uses Next.js `rewrites` to proxy `/api/*` requests to Django (`BACKEND_URL`), eliminating CORS configuration and keeping session and CSRF cookies first-party.

## Why Turso?

Render's free tier uses an ephemeral filesystem that resets on every redeploy or restart, meaning a local SQLite file on Render would lose all meetings and users. **Turso** provides hosted libSQL/SQLite over HTTP via `django-libsql-backend`, keeping SQLite semantics and Django ORM compatibility while persisting data safely in the cloud.

## Tech Stack

- **Frontend:** Next.js 15 (App Router, JavaScript/JSX client components), Tailwind CSS, Lucide Icons, WebRTC (`RTCPeerConnection`, `getUserMedia`, `getDisplayMedia`)
- **Backend:** Django 5, plain `JsonResponse` function views, Gunicorn
- **Database:** SQLite locally / Turso (`libsql://`) in production via `django-libsql-backend`
- **Hosting:** Render (Django Web Service) + Netlify (Next.js)

## Database Schema

Built-in Django `User` plus four models in `backend/meetings/models.py`:

| Model | Key Fields | Purpose |
|---|---|---|
| `Meeting` | `meeting_code` (unique 10-digit), `title`, `description`, `host` (FK `User`), `is_scheduled`, `scheduled_start` (UTC), `duration_minutes`, `status` (`scheduled` / `live` / `ended`), `created_at`, `started_at`, `ended_at` | Stores instant, scheduled, live, and ended meetings |
| `Participant` | `meeting` (FK `Meeting`), `user` (nullable FK `User`), `display_name`, `is_host`, `is_muted`, `is_video_off`, `is_screen_sharing`, `status` (`joined` / `left` / `removed`), `joined_at`, `left_at` | Tracks attendees, guest joins, mute/video state, and host removals |
| `ChatMessage` | `meeting` (FK `Meeting`), `participant` (FK `Participant`), `sender_name`, `content`, `created_at` | Persists real-time in-meeting chat messages |
| `Signal` | `meeting` (FK `Meeting`), `sender` (FK `Participant`), `recipient` (FK `Participant`), `kind` (`offer` / `answer` / `ice` / `bye`), `payload`, `created_at` | Relays WebRTC SDP/ICE signaling over 3-second polling |

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/csrf/` | Issues CSRF cookie & token |
| `GET` | `/api/health/` | Health check |
| `GET` | `/api/me/` | Returns current user (auto-logs in seeded `Alex Morgan` on initial visit) |
| `POST` | `/api/auth/signup/` | Register a new user |
| `POST` | `/api/auth/login/` | Sign in by username/email (or demo user) |
| `POST` | `/api/auth/logout/` | Sign out |
| `GET` | `/api/meetings/upcoming/` | Lists scheduled upcoming & currently live meetings (supports `?q=`) |
| `GET` | `/api/meetings/recent/` | Lists ended meetings newest-first (supports `?q=`) |
| `POST` | `/api/meetings/instant/` | Creates a live instant meeting and joins host |
| `POST` | `/api/meetings/schedule/` | Schedules a future meeting (UTC) and returns invite path |
| `GET` | `/api/meetings/<code>/` | Validates a 10-digit meeting code exists |
| `POST` | `/api/meetings/<code>/join/` | Joins meeting with display name (transitions scheduled → live) |
| `POST` | `/api/meetings/<code>/leave/` | Leaves meeting (host leaving ends meeting for all) |
| `GET` | `/api/meetings/<code>/participants/` | Polled every 3s for active participants, host mute/remove status, chat, and WebRTC signals |
| `POST` | `/api/meetings/<code>/media/` | Updates participant mic/camera/screen-share status |
| `POST` | `/api/meetings/<code>/chat/` | Sends an in-meeting chat message |
| `POST` | `/api/meetings/<code>/signal/` | Sends WebRTC signaling message to a peer |
| `POST` | `/api/meetings/<code>/mute-all/` | Host-only: mutes all non-host participants (403 otherwise) |
| `POST` | `/api/participants/<id>/mute/` | Host-only: mute/unmute a participant |
| `POST` | `/api/participants/<id>/remove/` | Host-only: remove a participant from the meeting |

## Environment Variables

Never commit real secrets. Set these in `.env` locally or in Render / Netlify dashboards:

### Backend (Render)
- `DJANGO_SECRET_KEY` — Long random secret key
- `DJANGO_DEBUG` — `False` in production (`True` locally)
- `TURSO_DB_URL` — `libsql://your-db-name.turso.io`
- `TURSO_AUTH_TOKEN` — Token from `turso db tokens create <db-name>`
- `ALLOWED_HOSTS` — e.g. `your-backend.onrender.com`
- `CSRF_TRUSTED_ORIGINS` — e.g. `https://your-site.netlify.app`

### Frontend (Netlify)
- `BACKEND_URL` — e.g. `https://your-backend.onrender.com` (read at **build time** by `next.config.js`; redeploy Netlify if changed)
- Optional TURN vars for restrictive NATs: `NEXT_PUBLIC_TURN_URL`, `NEXT_PUBLIC_TURN_USERNAME`, `NEXT_PUBLIC_TURN_CREDENTIAL`

## Local Setup

### 1. Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed
python manage.py runserver 8000
```

### 2. Frontend
```bash
cd frontend
npm install
# Optional if backend is not on http://127.0.0.1:8000:
# set BACKEND_URL=http://127.0.0.1:8000
npm run dev
```
Open `http://localhost:3000`.

### 3. Run Backend Tests
```bash
cd backend
python manage.py test meetings
```

## Assumptions & Notes

- **Default User:** Visiting `/` auto-logs in the seeded demo user **Alex Morgan** (`alex.morgan`) unless you explicitly sign out.
- **Polling Interval:** The meeting room polls `/api/meetings/<code>/participants/` every **3 seconds** to keep Turso HTTP database calls lightweight while syncing participants, host mute/remove actions, chat, and WebRTC signaling.
- **Media & WebRTC:** Local camera/mic (`getUserMedia`) and screen share (`getDisplayMedia`) work directly in browser; peer-to-peer WebRTC media uses STUN (`stun.l.google.com`) + optional TURN via `NEXT_PUBLIC_TURN_*` env vars.
- **Render Cold Start:** Render's free web service sleeps after ~15 minutes of inactivity; the first request after idle may take ~30–60 seconds to wake up.

## Deployment Links

- **Live App (Netlify):** https://zoom-clone-django.netlify.app
- **Backend API (Render):** https://zoom-clone-django.onrender.com
- **GitHub Repository:** https://github.com/Akshat-hub7/zoom-clone-django

## Screenshots

### Home Dashboard

Start instant meetings, join by meeting ID, schedule sessions, and view today’s live meetings.

![Zoom Clone home dashboard](docs/screenshots/home.png)

### Meetings Calendar

Browse live, upcoming, and recent meetings from a calendar-based dashboard.

![Zoom Clone meetings calendar](docs/screenshots/meetings.png)

### Schedule Meeting

Create a meeting with a topic, optional description, date, time, and duration.

![Zoom Clone meeting scheduler](docs/screenshots/schedule.png)
