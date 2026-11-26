# cheatsheet.wiki

This repo is a real full-stack app: a Vite + React frontend that fetches data from a Node + Express + Prisma + SQLite backend.

## Project structure

```
CheatSheetWiki/
├── app/           Vite + React frontend (fetches from API)
├── server/        Node + Express + Prisma + SQLite backend
└── archive/       former Next.js app (preserved for reference)
```

<<<<<<< HEAD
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
=======
## Backend (`server/`)
>>>>>>> 4727e97 (Spice up UI: heading colors, section palettes, animated header wave)

Express REST API backed by SQLite via Prisma. Full CRUD for articles, tags, guestbook entries, and photos.

<<<<<<< HEAD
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
=======
### Endpoints
>>>>>>> 4727e97 (Spice up UI: heading colors, section palettes, animated header wave)

| Resource | Endpoints |
|---|---|
| Articles | `GET /articles?category=&tag=`, `GET /articles/:slug`, `POST /articles`, `PUT /articles/:slug`, `DELETE /articles/:slug` |
| Contributors | `GET /contributors`, `GET /contributors/:username` |
| Search | `GET /search?q=&category=&tag=` |
| Tags | `GET /tags` |
| Guestbook | `GET /guestbook`, `POST /guestbook`, `DELETE /guestbook/:id` |
| Photos | `GET /photos`, `POST /photos`, `PUT /photos/:id`, `DELETE /photos/:id` |
| SEO | sitemap at `/sitemap.xml`, robots at `/robots.txt` |

### Article payload shape (`POST`/`PUT`)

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

Valid `category` values: `software development`, `red team`, `blue team`, `bug bounty`, `life`.

<<<<<<< HEAD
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
=======
### Before you deploy

1. **Add auth to `/admin` and write endpoints.** Right now anyone who finds `/admin` (or hits the API directly) can create/edit/delete articles and photos, and delete guestbook entries. The `POST /guestbook` endpoint is meant to stay public; everything else should be locked down before this goes on the open internet. A simple approach: an API key or session-based admin login checked in Express middleware, applied to all routes except `GET` and `POST /guestbook`.
2. **Swap SQLite for Postgres if you want multi-instance deploys.** Changing `provider = "sqlite"` to `"postgresql"` in `schema.prisma` and pointing `DATABASE_URL` at a real Postgres instance (e.g. Neon, Supabase, or your own) is the only change needed — the rest of the code is provider-agnostic.
3. **Rate-limit the public guestbook POST** so it can't be spammed.
4. **Serve the sitemap and robots.txt** from the frontend build output (`app/public/`).

## Frontend (`app/`)

`Vite + React` frontend that fetches from the API. `lib/data.ts` is gone. `lib/api.ts` is a typed fetch client, `lib/hooks.ts` provides `useArticles`, `useArticle`, `useTags`, `useSearch`, `useContributors`, `useGuestbook`, `usePhotos` for data loading with loading/error states. Pages fetch instead of importing static arrays.

### Key features

- **Obsidian import** — run `npm run import:obsidian -- --dir ~/vault/Publish/cheat-sheets` to import markdown notes from an Obsidian vault. Supports frontmatter, `[[wikilinks]]` → relative links, `> [!NOTE]` callouts, and inline `#tags`.
- **Full-text search** — `?q=` on `/notes` uses Meilisearch when `MEILISEARCH_HOST` is set, otherwise falls back to SQLite `LIKE` search.
- **Category and tag filters** — URL‑driven via `?category=` and `?tag=` query params, persist in the browser URL, and are linkable from the command palette.
- **Contributors page** — read‑only list of profiles at `/contributors`.
- **SEO meta** — `useSeo` hook sets `<title>`, `description`, OpenGraph, and Twitter cards on every page. Sitemap and robots.txt are served automatically.
- **Markdown renderer** — custom dependency‑free renderer in `lib/markdown.ts` handles headings, paragraphs, lists, fenced code blocks, tables, horizontal rules, and inline formatting (bold, italic, links, images).
- **Terminal‑flavoured styling** — preserved `prose-custom`, `code-block-chrome`, and bracket (`[ ]`) convention; no shadcn UI adopted.

### Setup

```bash
# 1. Backend
cd server
npm install
cp .env.example .env          # defaults are fine for local dev
npx prisma migrate dev --name init
npm run seed                  # loads original content into the DB
npm run dev                   # API at http://localhost:4000

# 2. Frontend
cd app
npm install
cp .env.example .env          # points VITE_API_URL at the local API
npm run dev                   # http://localhost:5173
```

### Scripts

**Server** (`server/package.json`):

- `npm run dev` — tsx watch mode
- `npm run build` — `tsc -p tsconfig.json`
- `npm run start` — `node dist/src/index.js`
- `npm run seed` — `tsx prisma/seed.ts`
- `npm run import:obsidian` — `tsx scripts/import-obsidian.ts`
- `npm run search:index` — `tsx scripts/index-meilisearch.ts`
- `npm run sitemap` — `tsx scripts/generate-sitemap.ts`

**Frontend** (`app/package.json`):

- `npm run dev` — `vite`
- `npm run build` — `tsc -b && vite build`
- `npm run lint` — `eslint .`
- `npm run preview` — `vite preview`

### SEO

Each page uses the `useSeo` hook from `lib/seo.ts` to set:

- `<title>` and `meta description`
- OpenGraph (`og:title`, `og:description`, `og:url`, `og:type`, `og:image`)
- Twitter cards (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`)
- Canonical URL
- robots.txt and sitemap.xml are served from `app/public/`

Leave `MEILISEARCH_HOST` empty in `server/.env` to use the SQLite fallback; set it to run Meilisearch full‑text search and run `npm run search:index` to rebuild the index.

### Obsidian workflow

1. Create notes in Obsidian as markdown.
2. Publish them to a folder with frontmatter: `title`, `category`, `tags`, `date`, `description`.
3. Run `npm run import:obsidian -- --dir ~/vault/Publish/cheat-sheets` to import into the database.
4. The importer:
   - Derives a slug from the filename (or frontmatter `title`).
   - Converts `[[wikilinks]]` to relative `[link](/article/slug)` links.
   - Converts `> [!NOTE]` / `> [!WARNING]` callouts to styled blocks.
   - Extracts inline `#tags` and stores them as article tags.
   - Merges with existing articles by slug (re‑upsert).
5. Imported articles render via the custom markdown renderer, which handles headings (TOC), lists (— → `-`), fenced code blocks with terminal chrome, and tables.

### Archival note

The original Next.js app formerly at `cheatsheet-wiki/` has been moved to
`archive/cheatsheet-wiki-next/` and preserved for reference. It was a generic
shadcn blog that did not faithfully represent the cheatsheet.wiki editorial
styling or data model.

## Contributing

Wanted to add a new article or fix a typo? Send a pull request — the `/admin`
routes are read‑only for now; use the API or open an issue to propose changes.
>>>>>>> 4727e97 (Spice up UI: heading colors, section palettes, animated header wave)
