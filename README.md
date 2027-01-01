# Zero-Trust Access Lab

![CI](https://github.com/Taje-P-A-Thomas/zero-trust-access-lab/actions/workflows/ci.yml/badge.svg)

Design who can do what, then watch every request get checked by a live policy engine and written to a tamper-evident audit log.

Designed and Developed by Tajé Pierre André Thomas.

**Live demo:** https://taje-rbac-security-matrix.vercel.app  
**Portfolio pillar:** Data & Governance  
**More of my work:** [all projects](https://github.com/Taje-P-A-Thomas?tab=repositories)

## Screenshots

![Access overview: decisions per hour, why requests were denied and the audit chain check](docs/screenshots/overview.jpg)
_Access overview: decisions per hour, why requests were denied and the audit chain check._

![Access matrix: roles by resources, with inherited and conditional permissions](docs/screenshots/access-matrix.jpg)
_Access matrix: roles by resources, with inherited and conditional permissions._

![Owner view (read-only in the demo): accounts, data health and records by table](docs/screenshots/owner-view.jpg)
_Owner view (read-only in the demo): accounts, data health and records by table._

## The problem

Access rules that live in people's heads, or in scattered settings, leave gaps that nobody notices until something goes wrong.

## What it does

Build a role-based access matrix with conditions like MFA, network, working hours and amount limits. A default-deny policy engine decides each API request and explains why, and every decision goes into a hash-chained audit log you can verify.

- Roles with inheritance and a resource by action matrix
- Conditions: MFA, network, working hours, amount limits
- Policy engine with explainable, default-deny decisions
- Traffic simulator for realistic API activity
- SHA-256 hash-chained audit log with one-click verification

## Who it's for

IT, security and compliance teams, and students learning access control. A teaching sandbox, not a security product.

## How it works

Build a role-based access matrix with conditions like MFA, network, working hours and amount limits. A default-deny policy engine decides each API request and explains why, and every decision goes into a hash-chained audit log you can verify.

## Built with

| | |
|---|---|
| **Languages** | JavaScript (JSX), SQL, CSS |
| **Tools** | Next.js 15 (App Router), React 19, Server Actions, Route Handlers, Neon Postgres (pg), shared @pillar/core package (sign-in, database, SVG charts), Vercel, RBAC policy engine, SHA-256 hash chain (Node crypto) |
| **Architecture** | Browser → Next.js 15 App Router on Vercel (React Server Components and Server Actions) → RBAC policy engine and traffic simulator, with a SHA-256 hash-chained audit log → shared core: hashed cookie session tokens, scrypt-hashed passwords, activity log and owner view → Neon Postgres (own table prefix) |

## Accessibility and quality

- Every field has a name a screen reader reads out, including the fields inside tables.
- A "Skip to content" link, a clear keyboard focus ring, and dialogs that keep focus inside until you close them.
- Text colours meet contrast guidelines, and buttons are at least 40 px tall on phones.
- Loading, error and "page not found" screens, so nothing ever shows a blank page.
- A share image and preview text for links posted in chats and social apps.
- Security headers (HSTS, no-sniff, frame and referrer rules) on every response.

## Accounts, owner view and your data

- **Accounts.** Email and password sign-up (scrypt with a salt per password), or one tap on the shared demo account. The session cookie holds a random 32-byte token and the database keeps only its SHA-256 hash; sessions last 30 days. Wrong passwords are limited per email (5) and per address (20) in 15 minutes, counted in Postgres.
- **Your records only.** Every API route needs a signed-in account and looks records up together with the account's id, so nobody can read or change someone else's rows (a test checks every route for this).
- **Your account** (`/account`): change your name, download everything you saved (one JSON file, or a CSV per table), see your recent activity, sign out other devices, or delete the account and all its data.
- **Owner view** (`/admin`): accounts with their role, records and last visit, recent activity across the app, rows per table and data-health checks (database response time, demo freshness, old sessions, sign-in lockouts). Owners can change roles. The demo account sees a read-only version with every other person's name and email hidden.
- **Activity log.** Every sign-in, sign-out and change through the API is written to `rbac_activity` (what and when, never passwords, tokens or form contents). The newest 500 entries per account are kept, for 90 days.
- **When the database is away,** the sign-in page and every save say so plainly instead of failing silently, and requests time out after 25 seconds with a clear message.

### Colour

One primary button colour (the brand, solid, with white text at 4.5:1 contrast or better), green only for done or confirmed, amber for pending or needs a look, red only for errors and delete buttons, and calm white or grey for everything else. A test checks every brand colour against these rules.

### Data model

Shared tables: `rbac_users` (email, name, password hash, `role` = member or owner, last seen), `rbac_sessions` (token hash, expiry), `rbac_login_attempts` and `rbac_activity`. This app's own tables, each tied to an account:

| Table | Holds |
|---|---|
| `rbac_roles` | Roles |
| `rbac_resources` | Resources |
| `rbac_grants` | Grants |
| `rbac_principals` | People and services |
| `rbac_audit` | Audit log |

### API

| Method | Path | Who |
|---|---|---|
| GET | `/api/audit` | signed in, own records only |
| POST | `/api/audit/clear` | signed in, own records only |
| GET | `/api/audit/export` | signed in, own records only |
| POST | `/api/audit/tamper` | signed in, own records only |
| GET | `/api/audit/verify` | signed in, own records only |
| POST | `/api/decide` | signed in, own records only |
| PUT | `/api/grants` | signed in, own records only |
| GET, POST, PATCH, DELETE | `/api/gw/:path*` | signed in, own records only |
| GET | `/api/health` | public |
| GET | `/api/model` | signed in, own records only |
| POST | `/api/principals` | signed in, own records only |
| PATCH, DELETE | `/api/principals/:id` | signed in, own records only |
| POST | `/api/resources` | signed in, own records only |
| PATCH, DELETE | `/api/resources/:id` | signed in, own records only |
| POST | `/api/roles` | signed in, own records only |
| PATCH, DELETE | `/api/roles/:id` | signed in, own records only |
| POST | `/api/simulate` | signed in, own records only |
| GET | `/api/account/export?format=json` or `?format=csv&table=<name>` | signed in, own records only |

## Outcome

Access that is easy to reason about, decisions that explain themselves and a log that shows if anyone tampered with it. Concept app: every company, person and figure in the demo is fictional.

## Checks

`npm run lint`, `npm run format:check`, `npm run typecheck` (JSDoc type check) and `npm test` (unit tests of the calculations and of sign-in) run anywhere.
`npm run build && npm run test:smoke` starts the app against a Postgres `DATABASE_URL` and opens every page.
GitHub Actions runs all of these on every push.

## Run it on your own computer

You need Node.js 20 or newer and a Postgres database (a free Neon one works).

```bash
npm install
cp .env.example .env.local    # then put your connection string in it
npx next dev -p 3105
```

Open http://localhost:3105 and press **Explore the demo account**. The app creates its own tables on first use and builds the demo account the first time someone opens it.

## Deploy on Vercel + Neon

1. In Neon, create a project, press **Connect**, turn on **Connection pooling** and copy the connection string (the host has `-pooler` in it).
2. In Vercel, import this repository as a new project. Leave **Root Directory** empty; Next.js is detected automatically.
3. Add one environment variable, `DATABASE_URL`, with the Neon string, and deploy.

Sign-in uses the database, so no other key is needed. Optionally, set `ADMIN_EMAILS` (comma-separated account emails) to choose who gets the owner view. Optionally, set `ADMIN_EMAILS` (comma-separated account emails) to choose who gets the owner view. The app's tables have their own prefix, so it can share a database with my other apps.

## Code layout

```
app/              pages, server actions and API routes (Next.js App Router)
components/       this app's React components
lib/              this app's logic and database helpers
packages/core/    shared core: sign-in, database helper, charts, formatting and styles
```

`packages/core` is the same small library all ten of my data and venture apps use, copied in so this repo stands alone.

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
