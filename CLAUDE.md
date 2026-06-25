# CLAUDE.md — SozialApp

This file documents the codebase structure, development conventions, and workflows for AI assistants working on this project.

---

## Project Overview

**SozialApp** is a social networking platform tailored for students of *Soziale Arbeit* (Social Work) in Germany. It combines a Twitter-like social feed with integrated academic tools: a research library, case-study browser, flashcard system with a Pomodoro timer, citation generator, grade calculator, an AI writing helper, and a mentoring/networking section.

The original product specification lives in `sozialapp.md`. **The app is now fully implemented and deployed** — code is the source of truth; `sozialapp.md` is historical context only.

**Language note:** The domain, comments, and many variable names are German (e.g., `ergebnis` = outcome, `dauer` = duration, `verfuegbar` = available, `formulierung` = phrasing). Keep new comments in German to match.

---

## Repository State

| Item | Status |
|---|---|
| Backend (Express + Mongoose) | Implemented — `server/` |
| Frontend (vanilla JS PWA) | Implemented — `client/` |
| AI writing helper | Implemented — `server/routes/gemini.js` (3-provider fallback) |
| Security hardening | Implemented (helmet, rate limiting, CORS allowlist, XSS escaping) |
| Tests | Not configured (`npm test` exits 1) |
| Deployment | **Render** (backend, full app) + **IONOS** (static client mirror) |

---

## Architecture

Single Node/Express app serves the API **and** the static client. The server starts independently of the DB (so it never crashes on a bad/missing `MONGODB_URI`), then connects to MongoDB and auto-seeds an empty database. The client is a framework-free PWA (service worker + manifest) that talks to the same origin (`BACKEND_URL = ''`).

```
/sozialApp
├── client/                 # Vanilla JS PWA frontend
│   ├── index.html          # Auth + social feed page (SPA entry)
│   ├── app.js              # Feed logic: auth, posts, likes, comments, follow
│   ├── style.css
│   ├── research.html       # Research & learning tools page
│   ├── research.js         # Library, cases, flashcards+Pomodoro, citations, grades, AI helper
│   ├── research.css
│   ├── config.js           # window.BACKEND_URL ('' = same-origin)
│   ├── darkmode.js         # Theme toggle
│   ├── sw.js               # Service worker (offline cache; bump version to bust)
│   ├── manifest.json       # PWA manifest
│   └── assets/             # Icons (192/512 png, svg)
│
├── server/                 # Node.js / Express backend
│   ├── server.js           # Entry: starts server, connects DB, auto-seed
│   ├── app.js              # Express setup: helmet, CORS allowlist, routes, static, SPA fallback
│   ├── seed.js             # Seed data (run via `npm run seed` or auto on empty DB)
│   ├── models/
│   │   ├── User.js         # User
│   │   ├── Post.js         # Post (+ embedded comments)
│   │   └── Research.js     # LibraryItem, CaseStudy, Flashcard, Group, Mentor, Resource
│   ├── routes/
│   │   ├── auth.js         # /api/auth   (register, login)
│   │   ├── posts.js        # /api/posts  (feed CRUD, likes, comments)
│   │   ├── research.js     # /api/research (library, cases, flashcards, groups, mentors, resources)
│   │   ├── users.js        # /api/users  (profile, follow)
│   │   └── gemini.js       # /api/gemini (AI writing helper, 3-provider fallback)
│   └── middleware/
│       ├── auth.js         # JWT verification (x-auth-token header)
│       └── rateLimit.js    # authLimiter / aiLimiter / writeLimiter
│
├── package.json
├── .env.example            # Template — copy to .env (never commit .env)
├── render.yaml             # Render backend service definition
├── Procfile                # web: npm start
├── .ionos.yaml             # IONOS static deploy (document-root /client)
├── sozialapp.md            # Original spec (historical)
└── CLAUDE.md               # This file
```

---

## Technology Stack

### Backend
| Package | Version | Purpose |
|---|---|---|
| Express | ^4.18.2 | HTTP framework |
| Mongoose | ^7.0.3 | MongoDB ODM |
| bcryptjs | ^2.4.3 | Password hashing |
| jsonwebtoken | ^9.0.0 | JWT auth |
| helmet | ^7.1.0 | Security headers (CSP off until inline handlers removed) |
| express-rate-limit | ^7.4.0 | Brute-force / cost / spam limiting |
| express-validator + validator | ^7 / ^13.9 | Input validation |
| cors | ^2.8.5 | CORS allowlist via `ALLOWED_ORIGINS` |
| @google/generative-ai | ^0.24.0 | Gemini (AI helper) |
| multer | ^1.4.5-lts.1 | File uploads |
| dotenv | ^16.0.3 | `.env` loading |
| nodemon (dev) | ^2.0.22 | Auto-reload |

Node `>=18`, npm `>=9`.

### Frontend
HTML5 + CSS3 + **vanilla JS** (no framework). Fetch API for HTTP, `localStorage` for the JWT, service worker for offline/PWA.

---

## Environment Variables

Copy `.env.example` → `.env` (never commit `.env`). On Render set these under *Environment*; on IONOS under *Umgebungsvariablen*.

| Var | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB Atlas connection string |
| `JWT_SECRET` | yes | ≥32 random chars |
| `ALLOWED_ORIGINS` | prod | Comma-separated CORS allowlist; empty = allow all (dev only, logs a warning) |
| `PORT` | no | Defaults to 5000; set by host in prod |
| `NODE_ENV` | no | `production` in prod |
| `FORCE_RESEED` | no | `true` wipes + reseeds DB on boot |
| `GEMINI_API_KEY` / `GROQ_API_KEY` | no | AI helper falls back to Pollinations.ai (no key) if absent |

---

## Development Scripts

```bash
npm install        # Install dependencies
npm run dev        # Start with nodemon (development)
npm start          # Start with node (production)
npm run seed       # Manually (re)seed the database
```

Dev server: `http://localhost:5000` — serves both API and client. Health check: `GET /health`.

---

## API Reference

**Base URL:** same origin + `/api` (client uses `BACKEND_URL=''`).
**Auth header:** `x-auth-token: <jwt>`

### Auth (`/api/auth`) — rate-limited (authLimiter: 20 / 15 min)
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/register` | — | Register new user |
| POST | `/login` | — | Login; returns `{ token }` |

### Posts (`/api/posts`)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | ✓ | Feed |
| POST | `/` | ✓ | Create post |
| DELETE | `/:id` | ✓ owner | Delete post |
| PUT | `/like/:id` | ✓ | Like |
| PUT | `/unlike/:id` | ✓ | Unlike |
| POST | `/comment/:id` | ✓ | Add comment |

### Users (`/api/users`)
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/me` | ✓ | Own profile |
| PUT | `/me` | ✓ | Update profile |
| GET | `/:username/posts` | — | A user's posts |
| PUT | `/follow/:id` | ✓ | Follow |
| PUT | `/unfollow/:id` | ✓ | Unfollow |

### Research (`/api/research`)
| Method | Path | Notes |
|---|---|---|
| GET | `/library` | `category`, `search` query params |
| GET | `/cases` | `category` |
| GET | `/flashcards` | — |
| POST | `/flashcards` | Public create — rate-limited (writeLimiter: 30 / h) + length/type validated |
| GET | `/groups` / `/mentors` / `/resources` | — |

### AI helper (`/api/gemini`) — rate-limited (aiLimiter: 10 / min)
| Method | Path | Description |
|---|---|---|
| POST | `/formulierung` | Rephrase/assist text. Provider fallback chain → Gemini → Groq (`llama-3.1-8b-instant`) → Pollinations.ai |

---

## Data Models

### User
```js
{ name, username (unique), email (unique), password (bcrypt-hashed),
  bio, emoji, profilePicture, followers: [ObjectId], following: [ObjectId], createdAt }
```

### Post
```js
{ user: ObjectId, text, image, likes: [ObjectId],
  comments: [{ user, text, createdAt }], createdAt }
```

### Research models (all exported from `Research.js`)
- **LibraryItem** — `title, author, year, category, publisher, description, pages`
- **CaseStudy** — `title, category, alter, emoji, situation, problem, intervention, ergebnis, dauer`
- **Flashcard** — `question, answer`
- **Group** — `name, members, icon, topic`
- **Mentor** — `name, fach, emoji, verfuegbar`
- **Resource** — `icon, name, desc, link`

---

## Security (see PR "Security hardening")

- **Stored XSS:** all user content is escaped before `innerHTML` in `client/app.js`.
- **Helmet** headers on; **CSP intentionally off** until inline `onclick` handlers are removed (follow-up).
- **CORS allowlist** via `ALLOWED_ORIGINS`; **NoSQL operator injection** guarded with `isString` checks on auth.
- **Rate limits:** `authLimiter` (20/15min), `aiLimiter` (10/min), `writeLimiter` (30/h).
- `trust proxy = 1` for correct client IP behind Render/IONOS; JSON body capped at 1mb.

---

## Code Conventions

- **Naming:** camelCase vars/functions, PascalCase models, lowercase route files. Comments in German.
- **Async:** `async/await` with try/catch in every route handler; error responses `{ msg }` with proper status (400/401/403/404/500).
- **Routing:** each file uses `express.Router()`, mounted in `server/app.js`. Protected routes apply `middleware/auth.js`. Static + SPA catch-all are mounted **after** the API routes.
- **Frontend:** global state at top of each script; `getElementById`; template literals for HTML (escape user content!); after editing `sw.js` cache, bump its version to force refresh.

### Auth flow
`POST /api/auth/login` → `{ token }` → `localStorage.setItem('token', …)` → send `x-auth-token` header → `middleware/auth.js` verifies and sets `req.user`.

---

## Testing

No suite configured. When adding: **Jest + supertest** for API integration tests under `server/__tests__/`, run via `npm test` (replace the placeholder script).

---

## Git Workflow

- Main branch: `main`. Feature branches off `main`; open a PR (don't push straight to `main`).
- Commit messages in English/German, imperative mood. Never commit `.env` or secrets.
- Deploys: pushing `main` deploys backend on Render; IONOS static deploy-on-push mirrors `/client`.
