# Cancer care platform (working name: Anidaso)

The central record for this project. Record every change, decision and open task here. Never put keys, passwords or patient information in it. Last updated 25 December 2026.

## Status

Phases 1 to 5 are built and tested: Knowledge Centre for 30 cancers, a cancer search engine, the symptom check, patient and clinic dashboards, and appointments. A test version is on Vercel. Until a database is connected it shows the public pages, search and the symptom check (nothing saved), and accounts, booking and forms stay closed. Use made-up data only.

| Phase | State |
| --- | --- |
| 1 Foundation: design, public site, sign-in, database, permissions, SEO, search, analytics | Built and tested |
| 2 Knowledge Centre (30 cancers, 4 explainers, 193-word dictionary) and cancer search | Built and tested |
| 3 Symptom check: fixed safety rules, OpenAI explanations, doctor review | Built and tested. Rules wait for clinical approval. Chatbot not started |
| 4 Patient and clinic dashboards, documents (PDF, images, DICOM files), notes, follow-ups | Built and tested. No DICOM viewer yet |
| 5 Specialist directory, booking, reschedule, cancel, reminders, notifications | Built and tested. Video calls use a link the doctor adds; messaging not started |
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
- **For AI explanations and meaning-based search**, add `OPENAI_API_KEY` (optional `OPENAI_MODEL`, default `gpt-4.1-mini`). Without it, the fixed explanations are used
- **For reminders**, add `CRON_SECRET` (any long random text)
- `APP_URL` is worked out from Vercel. Set it only for a custom domain

## Tests

- `npm test`: needs a separate database, `platform_test`. **It is wiped on every run.** Set `DATABASE_URL` to change it. `tests/care.test.ts` covers the safety rules, AI answer filtering (with a stand-in AI server), booking and search
- `node tests/e2e.mjs`: full walk in a browser, including a doctor joining, a symptom check, booking, upload, notes, review, reschedule and cancel. Needs an empty seeded database, the server running with `MAIL_MODE=file`, and `CHROME` set to a Chromium path. Run it against `npm run build && npx next start -p 4200`; the dev server can run out of memory on the full walk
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
| `src/app/actions.ts` | Account and staff form actions. Each one checks permission itself |
| `src/app/care-actions.ts` | Care, booking, documents, notes and clinic actions. Each one checks permission itself |
| `src/app/(app)/clinic` | Doctor dashboard: patients, records, reviews, schedule, public profile |
| `src/server/assess/` | Symptom check rules, AI explanation and saving |
| `src/proxy.ts` | Security policy, no caching or indexing of private pages |

## How the new parts work

- **Knowledge Centre** (`src/content/cancers.ts`, `dictionary.ts`): each cancer has key facts, symptoms, urgent signs, causes, prevention, screening, diagnosis, stages and treatment, every section with numbered sources. Pages at `/knowledge/[slug]` and `/dictionary/[slug]`. Breast and prostate keep their fuller centres
- **Search** (`src/server/search.ts`): full text plus fuzzy matching, US to UK spellings and synonyms, question intent (symptoms, causes, treatment, definitions), autocomplete, "did you mean", filters by kind and body system, and research links (PubMed, Europe PMC, Cochrane, ClinicalTrials.gov). With `OPENAI_API_KEY`, public pages are also embedded at build and blended in by meaning
- **Symptom check** (`src/server/assess/`): `engine.ts` holds fixed rules that decide urgency (emergency, urgent, soon, routine). The AI can only explain that result in plain words, from our sourced notes. Its answer is thrown away for fixed text if it diagnoses, gives odds, reassures falsely or cites a source we did not give it. Emergencies never go to the AI. Contact details are removed before anything is sent. No names or dates of birth are sent
- **Care records** (`src/server/care.ts`, `src/app/care-actions.ts`): symptom checks, documents, appointment reasons, notes and reviews are encrypted with `APP_ENCRYPTION_KEY`. A patient shares their record with a doctor by ticking the box when booking (this creates a care assignment), or a coordinator assigns one at `/staff/patients/[id]`. Either side can end it
- **Booking** (`src/server/booking.ts`): doctors set weekly hours at `/clinic/schedule`. Slots open from two hours ahead to four weeks. The database refuses two confirmed bookings at the same time. Accra time is treated as UTC (no daylight saving)
- **Reminders**: Vercel Cron calls `/api/cron/reminders` at 07:00 daily (`vercel.json`). It needs `CRON_SECRET` and refuses without it
- **Notifications**: in the account, and by email when Resend is set up. They never contain clinical details
- **Hero**: `src/components/hero-field.tsx`, a canvas of cells under a moving lens. It holds still for reduced motion and pauses off screen

## Database

`users`, `sessions`, `recovery_codes`, `auth_tokens`, `rate_limits`, `audit_log`, `specialties`, `specialty_items`, `sources`, `topics`, `topic_sources`, `glossary`, `faqs`, `practitioners`, `care_assignments`, `consents`, `contact_messages`, `search_documents`, `daily_counts`, `articles`, `article_sources`, `profiles`, `assessments`, `documents`, `clinical_notes`, `follow_ups`, `notifications`, `availability`, `appointments`. Full definitions are in `src/db/schema.ts`.

To add a cancer type, add an entry to `SPECIALTIES` and a colour theme in `globals.css`. Pages, menus and search follow from the data.

## Endpoints

| Address | Does |
| --- | --- |
| `POST /api/search` | Search and autocomplete, limited to what the person may see |
| `POST /api/assessment` | Runs a symptom check. Same-site only, 12 an hour per address |
| `GET /api/cron/reminders` | Daily reminders. Needs `Authorization: Bearer CRON_SECRET` |
| `GET /account/documents/[id]` | Downloads a document for its patient or an allowed clinician. Staff downloads are logged |
| `GET /account/data` | A person's own information as a file, with their opened health record for patients |
| `/sitemap.xml`, `/robots.txt` | For search engines |

Everything else is a server action in `src/app/actions.ts`.

## Access rules

- Roles and permissions are in `src/server/permissions.ts`, nowhere else
- Administrators cannot open medical records. Only the patient, or a clinician with a confirmed registration and an open assignment, can. Always use `canOpenRecord`
- Nobody can change their own role or give a role above their reach
- Every staff attempt to open a record is logged. The database refuses to edit or delete log entries
- A clinician sees a patient only through an open care assignment, created by the patient when booking (if they tick "share") or by a coordinator. A booking alone does not open the record
- Notes are private to the care team unless the doctor ticks "show to the patient"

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
| All cancer types in the Knowledge Centre now | Owner's choice, 25 December 2026 |
| Fixed rules decide urgency; the AI only explains | The AI must never diagnose or lower urgency. Its answers are filtered and fall back to fixed text |
| Patients choose to share their record when booking | Consent at the moment it matters. They can stop sharing at any time |
| A "Cancer care (all types)" area for assignments outside breast and prostate | Kept as a draft so it does not appear as a public centre |
| Release straight to the live site | Owner's choice, 25 December 2026 |
| Video calls use a link the doctor adds | No video provider chosen yet |

## Open tasks

- Choose the final name. Change it in `src/content/brand.ts` and `src/app/icon.svg`
- Connect a Neon database in Vercel, with the two secrets, to open accounts
- Connect email sending (Resend) with a verified domain
- Clinicians to review all medical pages
- Lawyer to review the draft terms and privacy pages
- Register with Ghana's Data Protection Commission and complete a privacy impact assessment before real patient data
- Clinicians to approve the symptom check rules (`src/server/assess/engine.ts`) and the urgent signs on every cancer page
- Add `OPENAI_API_KEY` and `CRON_SECRET` in Vercel
- Choose a video provider; add secure messaging and a DICOM viewer
- Add records and appointments to staff search
- Connect Search Console with `GOOGLE_SITE_VERIFICATION`

## Change log

### 25 December 2026: Knowledge Centre, search, symptom check, dashboards, booking, new hero

- Knowledge Centre: 30 cancer types, 4 explainers and a 193-word dictionary, with 83 new sources from WHO, IARC, NHS and NCI (all links checked 25 December 2026)
- Search: intent, synonyms and spellings, autocomplete, filters, research links, optional meaning-based results
- Symptom check at `/assessment`, saved to patient accounts and reviewed by doctors
- Patient dashboard (overview, symptom checks, appointments, documents, notifications, health profile) and clinic (patients, records, notes, follow-ups, reviews, schedule, public profile)
- Specialist directory and booking with reschedule, cancel, confirmations and daily reminders
- Coordinators assign clinicians at `/staff/patients/[id]`
- New hero with an interactive microscope lens
- 49 database tests and the full browser walk (42 checks at 1440, 820, 390 and 320 pixels) pass

### 24 December 2026: Phase 1

First build. All 30 database tests, the browser walk at 1440, 820, 390 and 320 pixels, and the analytics check pass.

Later the same day: colours changed from green, rose and blue to blue and black.

Prepared for Vercel: built-in copy for the public pages, Resend support, hosted build step.

Moved into the GreenCare repository and its Vercel project. Pushing to `main` updates the live site.
