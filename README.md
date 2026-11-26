# cheatsheet.wiki

## What changed

This repo used to be a pure frontend (Vite + React) with every article, guestbook
entry, and photo hardcoded in `app/src/lib/data.ts`. It's now a real full-stack app:

```
CheatSheetWiki/
├── app/      Vite + React frontend (unchanged tech, now fetches from an API)
└── server/   Node + Express + Prisma + SQLite backend (new)
```

- **Backend** (`server/`): Express REST API backed by SQLite via Prisma. Full CRUD
  for articles, tags, guestbook entries, and photos.
- **Frontend** (`app/`): `lib/data.ts` is gone. `lib/api.ts` is a typed fetch client,
  `lib/hooks.ts` provides `useArticles`, `useArticle`, `useTags`, `useGuestbook`,
  `usePhotos` for data loading with loading/error states. Pages fetch instead of
  importing static arrays.
- **New `/admin` route**: create/edit/delete articles and photos, delete guestbook
  entries. **No authentication yet** — see "Before you deploy" below.
- The homepage guestbook widget now has a real form that POSTs to the API, so
  visitors can actually sign it.

Your original 20 articles, 3 guestbook entries, and 4 photos were extracted from
the old `data.ts` and turned into `server/prisma/seed-data.json`, which the seed
script loads into the database — so you don't lose any content.

## Setup

### 1. Backend

```bash
cd server
npm install
cp .env.example .env          # defaults are fine for local dev
npx prisma migrate dev --name init
npm run seed                  # loads your original content into the DB
npm run dev                   # http://localhost:4000
```

### 2. Frontend

```bash
cd app
npm install
cp .env.example .env          # points VITE_API_URL at the local API
npm run dev                   # http://localhost:5173
```

Visit `http://localhost:5173` for the site, `/notes` for the list view,
`/article/:slug` for a post, and `/admin` to manage content.

## API reference

Base URL: `http://localhost:4000/api`

| Resource | Endpoints |
|---|---|
| Articles | `GET /articles?category=&tag=`, `GET /articles/:slug`, `POST /articles`, `PUT /articles/:slug`, `DELETE /articles/:slug` |
| Tags | `GET /tags`, `POST /tags`, `DELETE /tags/:name` |
| Guestbook | `GET /guestbook`, `POST /guestbook`, `DELETE /guestbook/:id` |
| Photos | `GET /photos`, `POST /photos`, `PUT /photos/:id`, `DELETE /photos/:id` |

Article payload shape (`POST`/`PUT`):

```json
{
  "slug": "my-post",
  "title": "My Post",
  "category": "software development",
  "date": "2026-07-01",
  "readingTime": "5 min",
  "description": "...",
  "content": "## heading\n\nbody text...",
  "tags": ["react", "typescript"],
  "codeBlocks": [{ "language": "ts", "code": "const x = 1;" }]
}
```

Valid `category` values: `software development`, `red team`, `blue team`,
`bug bounty`, `life`.

## Before you deploy

1. **Add auth to `/admin` and to the write endpoints.** Right now anyone who
   finds `/admin` (or hits the API directly) can create/edit/delete articles
   and photos, and delete guestbook entries. The `POST /guestbook` endpoint is
   meant to stay public (it's the point of a guestbook); everything else should
   be locked down before this goes on the open internet. A simple approach:
   an API key or session-based admin login checked in Express middleware,
   applied to all routes except `GET` and `POST /guestbook`.
2. **Swap SQLite for Postgres if you want multi-instance deploys.** Changing
   `provider = "sqlite"` to `"postgresql"` in `schema.prisma` and pointing
   `DATABASE_URL` at a real Postgres instance (e.g. Neon, Supabase, or your own)
   is the only change needed — the rest of the code is provider-agnostic.
3. **Rate-limit the public guestbook POST** so it can't be spammed.
