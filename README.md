# Anidaso: breast and prostate cancer care platform

A web platform for patients and cancer specialists in Ghana. It explains breast and prostate cancer in plain words with named medical sources, and is being built to let patients share records with a specialist who makes every medical decision. Anidaso is a working name.

**Test version. Do not enter real medical details.** No clinician has reviewed it yet, and it is not an approved medical device.

[Open the live test site](https://ai-powered-breast-prostate-cancer-s.vercel.app)

![Home page of the test site](docs/images/home.jpg)

## What works today

- Health information on breast and prostate cancer, with numbered sources, a glossary and common questions
- Search with autocomplete that copes with spelling mistakes and keeps search words out of the address bar
- Patient and staff accounts, with two-step sign-in required for staff
- Nine roles. Administrators cannot open medical records
- Staff area: people, content approval, contact messages, totals and an activity log that cannot be edited

Accounts and forms stay closed on the live site until a database is connected.

**Not built yet:** patient records, AI assessment, scan uploads and viewer, appointments, messaging and video. The phases are in [CLAUDE.md](CLAUDE.md#status).

## How it fits together

```mermaid
flowchart LR
  V[Visitor] --> P[Security layer<br/>src/proxy.ts]
  S[Patient or staff] --> P
  P --> W[Public pages]
  P --> A[Account and staff pages]
  A --> R[Permission rules<br/>src/server/permissions.ts]
  R --> D[(PostgreSQL)]
  W --> D
  R --> L[Activity log<br/>cannot be edited]
  A --> M[Email, through Resend]
```

Opening a medical record always takes this path:

```mermaid
flowchart TD
  Q[Someone asks to open a record] --> P{Is it their own?}
  P -- Yes --> O[Open]
  P -- No --> C{Clinician with a<br/>confirmed registration?}
  C -- No --> X[Refuse and log]
  C -- Yes --> G{Assigned to<br/>this patient?}
  G -- No --> X
  G -- Yes --> K[Open and log]
```

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, PostgreSQL 16, Drizzle and Zod. Hosted on Vercel.

## Run it on your computer

You need Node 22 and PostgreSQL 16.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in. Each setting is explained in that file
3. `npm run db:migrate`, then `npm run db:seed`
4. `npm run dev`, then open http://localhost:4200
5. Open http://localhost:4200/setup and enter your `SETUP_TOKEN` to create the first administrator

| Command | Does |
| --- | --- |
| `npm run typecheck` and `npm run lint` | Check the code |
| `npm test` | Database and permission tests. Wipes the `platform_test` database |
| `npm run test:browser` | Walks the running site in a browser |
| `npm run build` | Production build |

## If something goes wrong

| Problem | Fix |
| --- | --- |
| "Accounts are closed" on the live site | No database is connected. Follow [Hosting on Vercel](CLAUDE.md#hosting-on-vercel) |
| `/setup` says page not found | An administrator already exists. Sign in instead |
| Tests cannot connect | Start PostgreSQL and create the `platform_test` database, or set `DATABASE_URL` |
| No email arrives in development | Emails are saved as text files in `.dev-mail` |

## Common questions

**Does the AI diagnose cancer?** No. When it is built it will organise information, and a named clinician will make every decision.

**Can I add another cancer type?** Yes, from data rather than new pages. See [Database](CLAUDE.md#database).

**What was here before?** An earlier app called GreenCare. Its code is kept in the `greencare-backup` branch.

## More

- [CLAUDE.md](CLAUDE.md): full project record, security design, decisions and change log
- [CHANGELOG.md](CHANGELOG.md): what changed in each version
- [Report a security problem privately](https://github.com/joshuir/AI-Powered-Breast-Prostate-Cancer-Support-Platform/security/policy)

All rights reserved. See [LICENSE](LICENSE).
