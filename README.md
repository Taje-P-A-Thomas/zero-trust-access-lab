# Zero-Trust Access Lab

![CI](https://github.com/Taje-P-A-Thomas/zero-trust-access-lab/actions/workflows/ci.yml/badge.svg)

Design who can do what, then watch every request get checked by a live policy engine and written to a tamper-evident audit log.

**Live demo:** https://taje-rbac-security-matrix.vercel.app  
**Portfolio pillar:** Data & Governance  
**More of my work:** [all projects](https://github.com/Taje-P-A-Thomas?tab=repositories)

![Screenshot](docs/screenshot.jpg)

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
| **Architecture** | Browser → Next.js 15 App Router on Vercel (React Server Components and Server Actions) → RBAC policy engine and traffic simulator, with a SHA-256 hash-chained audit log → shared core: cookie sessions with scrypt-hashed passwords → Neon Postgres (own table prefix) |

## Accessibility and quality

- Every field has a name a screen reader reads out, including the fields inside tables.
- A "Skip to content" link, a clear keyboard focus ring, and dialogs that keep focus inside until you close them.
- Text colours meet contrast guidelines, and buttons are at least 40 px tall on phones.
- Loading, error and "page not found" screens, so nothing ever shows a blank page.
- A share image and preview text for links posted in chats and social apps.
- Security headers (HSTS, no-sniff, frame and referrer rules) on every response.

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

Sign-in uses the database, so no other key is needed. The app's tables have their own prefix, so it can share a database with my other apps.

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
