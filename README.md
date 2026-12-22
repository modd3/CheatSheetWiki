# cheatsheet.wiki

A full-stack knowledge base for terminal-flavoured cheat sheets and field notes: a Vite + React
frontend backed by a Node + Express + Prisma + PostgreSQL API.

- **Write and submit in-app** — contributors create an account, draft new articles or suggest edits
  to existing notes, and track their submission status.
- **Review before publishing** — reviewers approve or reject submissions with a note. Approval
  publishes a new article or applies an edit immediately and credits the contributor.
- **Attribution** — articles show their author and last editor; approved submissions automatically
  increment the contributor's count.
- **Public guestbook** — a message board on the homepage for greetings and quick feedback (separate
  from article contributions).

## Project structure

```
CheatSheetWiki/
├── app/           Vite + React frontend
├── server/        Node + Express + Prisma + PostgreSQL backend
└── archive/       former Next.js app (preserved for reference)
```

## Contributor workflow

1. Visit `/contribute` and create a contributor account (display name, username, password, optional
   GitHub username).
2. Submit either:
   - **a new cheat sheet** — title, slug, category, date, reading time, description, tags, markdown
     content and an optional note for the reviewer, or
   - **an edit to an existing note** — pick an article from `/contribute/edit/:slug` (or use the
     "suggest an edit" button on any article page), revise the snapshot and explain the change.
3. Track submissions under **my submissions**. Pending submissions can be withdrawn.
4. Once submitted, a **reviewer** or **admin** opens `/admin` → **review**, previews the markdown and
   either approves (publishes/applies + increments the contributor's count) or rejects with
   feedback. Rejected submissions keep the reviewer note visible to the submitter.

### Accounts and roles

| Role | How to get it | Can do |
|---|---|---|
| `contributor` | Self-register at `/contribute` | Submit new articles/edits, manage own profile, withdraw own pending submissions |
| `reviewer` | Promoted by an admin | Everything a contributor can do as an account, plus approve/reject submissions and manage content in `/admin` |
| `admin` | Promoted by an admin, or set directly in the database | Everything a reviewer can do, plus change contributor roles |

- Passwords are hashed with `scrypt`; sessions are opaque bearer tokens stored hashed in the
  database with a 30-day expiry.
- The pre-existing `API_ADMIN_TOKEN` remains as break-glass maintainer access for `/admin` and
  protected API writes. Contributor sign-in tokens live in `localStorage`; the admin token lives in
  `sessionStorage`.
- Promote a contributor to reviewer/admin from `/admin` → **contributors** (admin accounts only), or
  via `PATCH /api/contributors/:id`.
- Contributors edit their own profile (name, GitHub, bio, avatar URL, expertise) from the
  **profile** tab at `/contribute` or via `PATCH /api/auth/me`.

## Setup

### Prerequisites

- Node.js 20+ and npm
- PostgreSQL (the schema and migrations target PostgreSQL)

### 1. Backend

```bash
cd server
npm install
cp .env.example .env          # set DATABASE_URL and a 32+ character API_ADMIN_TOKEN
npx prisma migrate deploy     # applies committed migrations
npm run seed                  # optional: load bundled seed content (wipes existing rows)
npm run dev                   # http://localhost:4000
```

The seed assigns the seeded articles to the primary contributor, who is marked `admin` but has no
password until one is created. To sign in as that account with a contributor session, add a password
hash directly or register a new contributor account at `/contribute` and promote it to `admin`
using the token sign-in at `/admin`.

To create an admin token locally: `openssl rand -base64 48`.

### 2. Frontend

```bash
cd app
npm install
cp .env.example .env          # points VITE_API_URL at the local API
npm run dev                   # http://localhost:5173
```

Routes: `/` homepage + guestbook, `/notes` list/search, `/article/:slug`, `/contributors`,
`/contribute` (and `/contribute/edit/:slug`), `/admin`, `/resume`.

## API reference

Base URL: `http://localhost:4000/api`

| Resource | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`, `POST /auth/check` |
| Submissions | `POST /submissions`, `GET /submissions/mine`, `DELETE /submissions/:id` (withdraw), `GET /submissions?status=` (reviewer/admin), `POST /submissions/:id/approve`, `POST /submissions/:id/reject` |
| Articles | `GET /articles?category=&tag=`, `GET /articles/:slug`, `POST /articles`, `PUT /articles/:slug`, `DELETE /articles/:slug` |
| Contributors | `GET /contributors`, `GET /contributors/:username`, `PATCH /contributors/:id` |
| Search | `GET /search?q=&category=&tag=` |
| Tags | `GET /tags` |
| Guestbook | `GET /guestbook`, `POST /guestbook`, `DELETE /guestbook/:id` |
| Photos | `GET /photos`, `POST /photos`, `PUT /photos/:id`, `DELETE /photos/:id` |
| Admin | `POST /admin/session` (validate a maintainer token or reviewer/admin account) |
| Health | `GET /health` |

### Authentication

Send `Authorization: Bearer <token>` on protected requests. All API writes require either the
`API_ADMIN_TOKEN` or a reviewer/admin contributor session, except:

- `POST /guestbook` (public, rate-limited)
- `/auth/*` routes (login/register are public; `/auth/me` needs a token)
- `/submissions` routes enforce their own rules: signed-in contributors create/list/withdraw their
  own submissions; reviewers/admins list and review all submissions.

### Submission payload (`POST /submissions`)

```json
{
  "kind": "new",
  "slug": "my-post",
  "title": "My Post",
  "category": "software development",
  "date": "2026-07-01",
  "readingTime": "5 min",
  "description": "...",
  "content": "## heading\n\nbody text...",
  "tags": ["react", "typescript"],
  "codeBlocks": [],
  "note": "optional note for the reviewer"
}
```

For edits, send `kind: "edit"` and `articleSlug` instead of a new `slug`. Omitted `tags` or
`codeBlocks` on an edit preserve the article's existing values.

Valid `category` values: `software development`, `red team`, `blue team`, `bug bounty`, `life`.

### Article payload (`POST`/`PUT /articles`)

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

## Database and migrations

Prisma targets PostgreSQL (`server/prisma/schema.prisma`). Migration history lives in
`server/prisma/migrations/`:

- `20261126184911_init` — base content tables (articles, tags, code blocks, guestbook, photos,
  contributors)
- `20261219000000_collaboration_workflow` — adds `Article.authorId`/`lastEditorId`,
  `Contributor.passwordHash`/`role`, `ContributorSession`, and `Submission`; backfills legacy
  articles to the primary contributor and marks that profile `admin`

Apply committed migrations with `npx prisma migrate deploy`. When changing the schema, create a new
migration (`npx prisma migrate dev --name <change>`) and commit it.

## Deployment

The app and API are built and deployed separately. The frontend is a static Vite site; the API is a
Node service backed by PostgreSQL.

Backend environment variables:

| Variable | Production value |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `API_ADMIN_TOKEN` | Unique secret of at least 32 characters; generate with `openssl rand -base64 48` |
| `CORS_ORIGIN` | Exact frontend origin(s), comma-separated when using multiple domains |
| `PORT` | Port supplied by the hosting platform |
| `TRUST_PROXY_HOPS` | Number of trusted reverse proxies in front of the API (usually `1` on a PaaS, otherwise `0`) |
| `NODE_ENV` | `production` |

Build and run the backend from `server/`:

```bash
npm ci
npm run build
npm run prisma:deploy
npm start
```

Build the frontend from `app/`, setting `VITE_API_URL` at build time to
`https://your-api.example.com/api` (or omit it when the frontend host proxies `/api` to the backend):

```bash
npm ci
npm run build
```

Configure the static host to serve `index.html` for client-side routes such as `/notes`,
`/article/:slug`, `/contribute`, and `/admin`. Serve the site and API over HTTPS.

Rate limiting: guestbook posts are limited to 5 per IP per minute per API process, and auth routes
to 20 per IP per minute. Configure `TRUST_PROXY_HOPS` correctly so rate limiting sees client IPs.
The health check at `GET /api/health` verifies database connectivity.

## Scripts

**Server** (`server/package.json`):

- `npm run dev` — tsx watch mode
- `npm run build` — `prisma generate && tsc -p tsconfig.json`
- `npm run start` — `node dist/src/index.js`
- `npm run prisma:migrate` — `prisma migrate dev`
- `npm run prisma:deploy` — `prisma migrate deploy`
- `npm run seed` — `tsx prisma/seed.ts`
- `npm run import:obsidian` — `tsx scripts/import-obsidian.ts`
- `npm run search:index` — `tsx scripts/index-meilisearch.ts`
- `npm run sitemap` — `tsx scripts/generate-sitemap.ts`

**Frontend** (`app/package.json`):

- `npm run dev` — `vite`
- `npm run build` — `tsc -b && vite build`
- `npm run lint` — `eslint .`
- `npm run preview` — `vite preview`

## Frontend notes

- `lib/api.ts` is a typed fetch client covering auth, submissions, articles, contributors,
  guestbook, photos, tags, and search.
- `lib/hooks.ts` provides `useArticles`, `useArticle`, `useTags`, `useSearch`, `useContributors`,
  `useGuestbook`, `usePhotos`, `useMySubmissions`, and `useAllSubmissions` with loading/error states.
- `hooks/useAuth.tsx` manages contributor sessions and admin-token sign-in.
- **Full-text search** — `?q=` on `/notes` uses Meilisearch when `MEILISEARCH_HOST` is set,
  otherwise falls back to database substring search.
- **Category and tag filters** — URL-driven via `?category=` and `?tag=`.
- **SEO** — `useSeo` sets title, description, OpenGraph, Twitter cards, and canonical URLs per page;
  `robots.txt` and `sitemap.xml` are served from `app/public/`.
- **Markdown renderer** — dependency-free renderer in `lib/markdown.ts` handles headings, lists,
  fenced code blocks, tables, blockquotes, and inline formatting. All raw HTML is escaped.
- **Shared UI primitives** — `.field`, `.btn*`, `.panel*`, `.pill*`, `.tab-btn*`, and `.md-preview`
  in `app/src/index.css`.

### Obsidian workflow

1. Create notes in Obsidian as markdown.
2. Publish them to a folder with frontmatter: `title`, `category`, `tags`, `date`, `description`.
3. Run `npm run import:obsidian -- --dir ~/vault/Publish/cheat-sheets` to import into the database.
4. The importer derives a slug, converts `[[wikilinks]]` to relative `/article/slug` links, converts
   `> [!NOTE]`/`> [!WARNING]` callouts to styled blocks, extracts inline `#tags`, and upserts by slug.

### Archival note

The original Next.js app formerly at `cheatsheet-wiki/` has been moved to
`archive/cheatsheet-wiki-next/` and preserved for reference. It was a generic shadcn blog that did
not faithfully represent the cheatsheet.wiki editorial styling or data model.

## Contributing

The preferred way to contribute is in-app: sign in at `/contribute`, submit a new cheat sheet or an
edit to an existing one, and a reviewer will approve or give feedback. The source is on GitHub at
<https://github.com/modd3/CheatSheetWiki>.
