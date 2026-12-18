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
- **New `/admin` route**: manage articles, photos, and guestbook entries after
  authenticating with the server-side admin token.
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
npm run prisma:migrate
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
`/article/:slug` for a post, and `/admin` to manage content. The local API admin
token is configured in `server/.env`.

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

## Deployment

The app and API are built and deployed separately. The frontend is a static Vite
site; the API is a Node service. Configure these backend environment variables:

| Variable | Production value |
|---|---|
| `DATABASE_URL` | SQLite URL on a persistent disk, e.g. `file:/data/cheatsheet.db` |
| `API_ADMIN_TOKEN` | Unique secret of at least 32 characters; generate with `openssl rand -base64 48` |
| `CORS_ORIGIN` | Exact frontend origin(s), comma-separated when using multiple domains |
| `PORT` | Use the port supplied by the hosting platform |
| `TRUST_PROXY_HOPS` | Number of trusted reverse proxies in front of the API (usually `1` on a PaaS, otherwise `0`) |
| `NODE_ENV` | `production` |

Build and run the backend from `server/`:

```bash
npm ci
npm run build
npm run prisma:deploy
npm start
```

Run `npm run seed` once if deploying the bundled starter content. Mount a
persistent disk at the path used by `DATABASE_URL` before starting the API:
SQLite data is lost when stored on an ephemeral filesystem and supports only a
single API instance. For multiple API instances, use a managed database and
configure Prisma for that provider before deployment.
Create and commit a Prisma migration whenever the schema changes; the deployment
command applies committed migrations and does not modify the schema automatically.

Build the frontend from `app/`, setting `VITE_API_URL` at build time to
`https://your-api.example.com/api` (or omit it when the frontend host proxies
`/api` to the backend):

```bash
npm ci
npm run build
```

Configure the static host to serve `index.html` for client-side routes such as
`/notes`, `/article/:slug`, and `/admin`.

The admin page asks for the API token; it is held in the browser's session
storage and sent only as a bearer token. Serve the site and API over HTTPS.
Every API write requires the token except public `POST /api/guestbook`; guestbook
submissions are limited to five per IP per minute per API process. Configure
`TRUST_PROXY_HOPS` correctly for your host so rate limiting sees client IPs.
The health check at `/api/health` verifies database connectivity.
