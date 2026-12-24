# Cancer care platform (working name: Anidaso)

The central record for this project. Record every change, decision and open task here. Never put keys, passwords or patient information in it. Last updated 24 December 2026.

## Status

Phase 1 is built and tested. A test version is on Vercel. Until a database is connected it shows the public pages and search only, and accounts and forms stay closed. Use made-up data only.

| Phase | State |
| --- | --- |
| 1 Foundation: design, public site, sign-in, database, permissions, SEO, search, analytics | Built and tested |
| 2 Patient and doctor areas, records, physician assignment | Not started. The access rule and tables exist |
| 3 AI assessment, chatbot, knowledge search (OpenAI), escalation, doctor review | Not started |
| 4 Uploads, DICOM storage and viewer | Not started |
| 5 Appointments, messaging, video | Not started |
| 6 Full CMS | Started: staff, content approval, contact messages, insights, activity log |
| 7 Safety, privacy and security assessment, launch | Not started |

## Stack

Next.js 16 (one app, clear modules), React 19, TypeScript, Tailwind 4, PostgreSQL 16, Drizzle, Zod. Tests: Vitest with a real database, and Playwright.

## Run it

Needs Node 22 and PostgreSQL 16.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in
3. `npm run db:migrate`, then `npm run db:seed`
4. `npm run dev`, then open http://localhost:4200
5. Open `/setup` and enter `SETUP_TOKEN` to create the first Super Administrator

In development, emails are saved as text files in `.dev-mail`.

## Hosting on Vercel

- `vercel.json` sets the build command and the London region
- **Without `DATABASE_URL`**, the build makes `preview-db.tar.gz`, a small built-in copy of the public content. Nothing typed into the site is kept, so accounts and forms are closed (`accountsOpen` in `src/db/index.ts`)
- **To open accounts:** in the Vercel project, open Storage and create a Neon database. It adds `DATABASE_URL` itself. Then add `APP_ENCRYPTION_KEY` and `SETUP_TOKEN` in the environment settings, redeploy, and open `/setup`. Each build updates the database
- **For patient sign-up, invitations and password resets**, also add `RESEND_API_KEY` and `MAIL_FROM`. Until then those three stay closed with a clear message
- `APP_URL` is worked out from Vercel. Set it only for a custom domain

## Tests

- `npm test`: needs a separate database, `platform_test`. **It is wiped on every run.** Set `DATABASE_URL` to change it
- `node tests/e2e.mjs`: full walk in a browser. Needs an empty seeded database, the server running with `MAIL_MODE=file`, and `CHROME` set to a Chromium path
- `node tests/analytics.mjs`: shows exactly what Google would receive. Run it after the walk, with `GA_ID=G-TEST SITE_INDEXABLE=true`

## Folders

| Path | Holds |
| --- | --- |
| `src/content/` | Brand name, sources, medical topics, glossary |
| `src/db/` | Tables, migration runner, seed |
| `src/server/` | Permissions, records rule, search, audit, counts, mail, sign-in |
| `src/app/(site)` | Public website |
| `src/app/(auth)` | Sign-in, register, reset, two-step, first setup |
| `src/app/(app)` | Patient account and staff area |
| `src/app/actions.ts` | Every form action. Each one checks permission itself |
| `src/proxy.ts` | Security policy, no caching or indexing of private pages |

## Database

`users`, `sessions`, `recovery_codes`, `auth_tokens`, `rate_limits`, `audit_log`, `specialties`, `specialty_items`, `sources`, `topics`, `topic_sources`, `glossary`, `faqs`, `practitioners`, `care_assignments`, `consents`, `contact_messages`, `search_documents`, `daily_counts`. Full definitions are in `src/db/schema.ts`.

To add a cancer type, add an entry to `SPECIALTIES` and a colour theme in `globals.css`. Pages, menus and search follow from the data.

## Endpoints

| Address | Does |
| --- | --- |
| `POST /api/search` | Search and autocomplete, limited to what the person may see |
| `GET /account/data` | A person's own information as a file |
| `/sitemap.xml`, `/robots.txt` | For search engines |

Everything else is a server action in `src/app/actions.ts`.

## Access rules

- Roles and permissions are in `src/server/permissions.ts`, nowhere else
- Administrators cannot open medical records. Only the patient, or a clinician with a confirmed registration and an open assignment, can. Always use `canOpenRecord`
- Nobody can change their own role or give a role above their reach
- Every staff attempt to open a record is logged. The database refuses to edit or delete log entries

## Security

| Area | How |
| --- | --- |
| Passwords | scrypt, at least 12 characters |
| Two-step sign-in | Required for staff, optional for patients. Codes work once. Secrets encrypted with AES-256-GCM |
| Sessions | Random tokens stored as hashes. Staff: 20 minutes idle, 10 hours at most. Patients: 60 minutes, 72 hours |
| Guessing | Limits by account and by address. Same replies whether or not an account exists |
| XSS, CSRF, SQL injection | Content policy with a fresh nonce, same-site cookies and origin checks, parameterised queries |
| Privacy | No symptoms, searches or names in addresses or analytics |

Not in place yet: web application firewall, backups and restore test, monitoring, penetration test, encryption at rest (depends on the host), automatic data deletion.

## SEO and analytics

- `SITE_INDEXABLE` stays `false` until launch is approved. After that, a medical page is listed only once a clinician has approved it
- Structured data: Organization, FAQPage, BreadcrumbList, MedicalWebPage with citations and reviewer
- Google Analytics loads only after consent, on public pages. It receives a page group such as `health-information`, never the page. **Turn off Enhanced Measurement in the GA4 property**
- `/staff/insights` shows daily totals held in our own database

## Medical content

- Every topic has numbered sources in `src/content/sources.ts`, with the date we last read them
- New content starts as "Waiting for clinical review". Running the seed again never overwrites an approved page
- The urgent-help list on `/safety` is not sourced line by line. A clinician must check it

## Decisions

| Decision | Why |
| --- | --- |
| Replaced the old GreenCare code in this repository. The old code is kept in the `greencare-backup` branch | Owner's choice, 24 December 2026. It changes an earlier choice to keep them apart |
| Drizzle instead of Prisma | Prisma's engine could not be downloaded in the build workspace. Same PostgreSQL database |
| One Next.js app instead of a separate NestJS service | The brief allows a modular monolith first |
| No Google Tag Manager | It lets outside scripts be added to a medical site without review |
| Search uses POST | Keeps health searches out of addresses and logs |
| OpenAI for Phase 3, behind a replaceable interface | Owner's choice |
| Blue and black palette. Breast pages use blue, prostate pages black. Red is kept for urgent medical warnings and errors only | Owner's request, 24 December 2026. The warning colour is for safety |
| Two voices: AI is dashed and labelled, clinicians are solid and named | People must always know who wrote something |

## Open tasks

- Choose the final name. Change it in `src/content/brand.ts` and `src/app/icon.svg`
- Connect a Neon database in Vercel, with the two secrets, to open accounts
- Connect email sending (Resend) with a verified domain
- Clinicians to review all medical pages
- Lawyer to review the draft terms and privacy pages
- Register with Ghana's Data Protection Commission and complete a privacy impact assessment before real patient data
- Natural-language search (Phase 3). Add records and appointments to search as they are built
- Connect Search Console with `GOOGLE_SITE_VERIFICATION`

## Change log

### 24 December 2026: Phase 1

First build. All 30 database tests, the browser walk at 1440, 820, 390 and 320 pixels, and the analytics check pass.

Later the same day: colours changed from green, rose and blue to blue and black.

Prepared for Vercel: built-in copy for the public pages, Resend support, hosted build step.

Moved into the GreenCare repository and its Vercel project. Pushing to `main` updates the live site.
