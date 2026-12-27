# Cancer care platform (working name: Anidaso)

The central record for this project. Record every change, decision and open task here. Never put keys, passwords or patient information in it. Last updated 27 December 2026.

## Status

Phases 1 to 6 are built and tested: Knowledge Centre for 30 cancers, a cancer search engine, a Research page with evidence reports, a chat assistant, the symptom check, patient and clinic dashboards, secure messages, video visits, a medical scan viewer, a hospital finder, appointments with reminders, and full content management. A test version is on Vercel. Until a database is connected, real accounts stay closed, but the three demo accounts work (their changes reset after a while). Use made-up data only.

| Phase | State |
| --- | --- |
| 1 Foundation: design, public site, sign-in, database, permissions, SEO, search, analytics | Built and tested |
| 2 Knowledge Centre (30 cancers, 13 guides, 256-word dictionary), cancer search by words and by meaning, and Research: evidence reports, comparisons and statistics | Built and tested |
| 3 Symptom check: fixed safety rules, OpenAI explanations, doctor review. Chat assistant | Built and tested. Rules wait for clinical approval |
| 4 Patient and clinic dashboards, health profile, scans and documents up to 60 MB, DICOM viewer, doctor feedback and image marks, notes, follow-ups | Built and tested |
| 5 Specialist directory, booking, reschedule, cancel, day/week/month schedule, configurable reminders, notifications, secure messages, built-in video visits | Built and tested |
| 6 Full CMS: staff, all public content with history, website words, source checks, approval, contact messages, insights, activity log | Built and tested |
| 7 Safety, privacy and security assessment, launch | Started: account closure and automatic clean-up. The outside assessments are not started |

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
- **Without `DATABASE_URL`**, the build makes `preview-db.tar.gz`, a small built-in copy of the public content. Nothing typed into the site is kept, so real accounts and forms are closed (`accountsOpen` in `src/db/index.ts`). The demo accounts still work, in memory (`dataOpen`)
- **To open accounts:** in the Vercel project, open Storage and create a Neon database. It adds `DATABASE_URL` itself. Then add `APP_ENCRYPTION_KEY` and `SETUP_TOKEN` in the environment settings, redeploy, and open `/setup`. Each build updates the database
- **For patient sign-up, invitations and password resets**, also add `RESEND_API_KEY` and `MAIL_FROM`. Until then those three stay closed with a clear message
- **For AI explanations and meaning-based search**, add `OPENAI_API_KEY` (optional `OPENAI_MODEL`, default `gpt-4.1-mini`). Without it, the fixed explanations are used
- **For reminders**, add `CRON_SECRET` (any long random text). Reminder emails are timed by Resend, so the once-a-day limit on free Vercel timers does not matter. On a paid plan, or with an outside scheduler, `/api/cron/reminders` can be called as often as you like
- **For video visits on strict networks**, add `TURN_URL`, `TURN_USERNAME` and `TURN_PASSWORD` from a relay provider. Without them, calls connect directly, which some mobile and office networks block
- `APP_URL` is worked out from Vercel. Set it only for a custom domain

## Tests

- `npm test`: needs a separate database, `platform_test`. **It is wiped on every run.** Set `DATABASE_URL` to change it. `tests/care.test.ts` covers the safety rules, AI answer filtering (with a stand-in AI server), booking and search
- `tests/complete.test.ts` covers the assistant, content management, source checks, messages, video visits, scan reading against reference values (`tests/fixtures`, public test files from pydicom), large files, search and housekeeping
- `tests/research.test.ts` covers Research and Ask with stand-ins for Europe PMC, PubMed, ClinicalTrials.gov, the NCI dictionaries and the AI
- `node tests/standin.mjs`: a stand-in for those services (invented papers). Start it and the site as its first lines say before `complete.mjs`, or the parts named `ask` and `research` fail
- `node tests/complete.mjs`: walks through the 27 December features in a browser, including a real call between two browsers, and checks every page at 8 widths. `BASE` can point at any copy of the site without a database
- `node tests/e2e.mjs`: full walk in a browser, including a doctor joining, a symptom check, booking, scan upload and marked review, health profile and consent withdrawal, the hospital finder, notes, reschedule and cancel. Start the site with `OVERPASS_URL=http://127.0.0.1:4301/api/interpreter NOMINATIM_URL=http://127.0.0.1:4301` so it uses the walk's stand-in map server. Needs an empty seeded database, the server running with `MAIL_MODE=file`, and `CHROME` set to a Chromium path. Run it against `npm run build && npx next start -p 4200`; the dev server can run out of memory on the full walk
- `node tests/demo.mjs`: signs in to both demo accounts on a site without a database, split across two servers as the live host may do. Steps are at the top of the file. The passwords come from the environment, never the file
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
| `src/app/(app)/clinic` | Clinician area: welcome page, schedule (day, week, month), appointments, availability, professional profile, patient records and reviews |
| `src/server/reminders.ts` | Plans and delivers appointment reminders |
| `src/server/demo.ts`, `src/content/demo/` | Demo people, sample records and sample files |
| `src/lib/` | Scan reading and grouping, visit times |
| `src/content/dictionary-more.ts` | Words added on 27 December, checked against the NCI dictionary |
| `src/server/assess/` | Symptom check rules, AI explanation and saving |
| `src/app/(site)/hospitals` | Hospital finder |
| `src/proxy.ts` | Security policy, no caching or indexing of private pages. Google Maps frames are allowed only on `/hospitals` |

## How the new parts work

- **Research** (`/research`, `src/app/research-actions.ts`, `src/server/evidence.ts`, `src/components/research.tsx`): three tabs. *Evidence report*: guidelines, reviews of studies, randomised trials, studies from Africa and the newest papers, live from Europe PMC, with what our pages say, statistics, open trials from ClinicalTrials.gov and numbered references (copy, RIS, BibTeX, print). *Compare*: two or three cancers side by side from our pages. *Statistics*: IARC estimates
  - What a study found is always the authors' own conclusion (`conclusionOf`), never rewritten. `signalOf` sorts conclusions into effect, no clear effect or not certain. The first sentence with a finding decides, and unclear wording gets no label. The page says a computer did this and can be wrong. Never loosen it without testing on real abstracts
  - Every word of the question must match first. If fewer than three reviews do, any one word is enough and the report says so
  - Only papers listed in PubMed. No retracted papers, preprints, comments or corrections (`SAFE`)
  - **PubMed is the backup** (`pubMed`, `toPubMed`): used for two minutes after Europe PMC fails, three requests a second at most
  - With `OPENAI_API_KEY`, a short AI summary is added, dashed and labelled. A point without a real source, or that breaks the `unsafe` filter, is dropped
  - Questions travel in the tab's memory, never in the address. Only totals per topic are counted. Danger signs stop a report and show 112
- **Statistics** (`src/content/stats.ts`): GLOBOCAN 2024 for Ghana, Africa and the world, typed from the IARC fact sheets. Update this file when IARC releases new estimates. "Deaths for every 100 cases" is our own division and must keep its note that it is not a survival rate
- **Guides** (`src/content/explainers.ts`): statistics, causes, prevention, diagnosis, new treatments, clinical trials, reading research, care in Africa, caring for someone. Each part cites its own sources

- **Ask, newer abilities** (same file as below, in `answer`; the older steps are in `core`): statistics (`figures`), "difference between A and B" (`difference`), common questions with one known answer (`DIRECT`), words and medicines from the live NCI dictionaries when ours has none (`src/server/nci.ts`), published studies for research questions and claims (`withStudies`), and pasted letters or reports (`explainText`), whose words are explained on our server and sent nowhere. Safety replies always come first. Answers can be short or detailed, copied with their sources, and opened as a full report
- **Assistant** (`src/server/assistant.ts`, `src/components/assistant.tsx`, `/assistant` and the Ask button): danger signs and personal crises get a fixed reply first and never go to the AI. "Do I have cancer?" and dose questions get a fixed, honest reply. Everything else comes from our own sourced pages, word for word, or written by the AI from those pages when `OPENAI_API_KEY` is set, through the same `unsafe` filter as the symptom check. Nothing typed is stored; only a daily total is counted. It can hand the question to the care team
- **Messages** (`src/server/messages.ts`): one sealed conversation per patient and clinician, open while there is an assignment or a booked visit. After that a clinician loses it and the patient can only read. A document can be attached. Notifications never quote a message
- **Video visits** (`src/server/visits.ts`, `src/components/visit-room.tsx`, `/visit/[id]`): direct browser-to-browser calls, not recorded. The server only passes the connection details, kept for a day. Open 15 minutes before to 1 hour after (always for the demo). The camera is allowed only on `/visit`, so links to it load the page fresh
- **Scan viewer** (`src/lib/dicom.ts`, `src/components/scan-viewer.tsx`): opens DICOM files in the browser, with slices, brightness, contrast, zoom, measuring, invert and marks. Files of the same kind, day and area are grouped as one series. It is not a certified diagnostic viewer
- **Large files** (`src/server/files.ts`, `/api/files`): up to 60 MB, sent in 3 MB pieces, each sealed. A document is visible only once `ready`. The type is read from the first bytes
- **Content management** (`src/server/cms.ts`, `/staff/content`): create, edit, hide and review pages, guides, words, questions and sources. Every save keeps the version before it in `content_revisions`. An edit asks for a new clinical review. **The seed never overwrites a row with `edited_at`.** Website words are in `site_settings`
- **Search index** (`src/db/search-index.ts`): built from the database, not from code, so edits are searchable at once. Call `rebuildIndex` after any change to public content
- **Search by meaning** (`src/server/meaning.ts`): word meanings learned from our own pages at build and after edits, with no outside service. Used together with OpenAI vectors when there is a key
- **Research papers** (`src/server/research.ts`): from Europe PMC, only when asked for. Our server makes the request
- **Own records in search**: people find their own appointments, documents and patients by name, type or date. Read live, never indexed, and nothing clinical
- **Source checks** (`src/server/freshness.ts`, `/staff/content/freshness`): the daily run opens a share of the sources and notes missing pages and publisher changes. People decide what to update
- **Housekeeping** (`src/server/housekeeping.ts`): follow-up reminders, accounts closed 30 days ago, expired sessions, unfinished uploads, old notifications and contact messages. Runs in the daily cron

- **Knowledge Centre** (`src/content/cancers.ts`, `dictionary.ts`): each cancer has key facts, symptoms, urgent signs, causes, prevention, screening, diagnosis, stages and treatment, every section with numbered sources. Pages at `/knowledge/[slug]` and `/dictionary/[slug]`. Breast and prostate keep their fuller centres
- **Search** (`src/server/search.ts`): full text plus fuzzy matching, US to UK spellings and synonyms, question intent (symptoms, causes, treatment, definitions), autocomplete, "did you mean", filters by kind and body system, and research links (PubMed, Europe PMC, Cochrane, ClinicalTrials.gov). With `OPENAI_API_KEY`, public pages are also embedded at build and blended in by meaning
- **Symptom check** (`src/server/assess/`): `engine.ts` holds fixed rules that decide urgency (emergency, urgent, soon, routine). The AI can only explain that result in plain words, from our sourced notes. Its answer is thrown away for fixed text if it diagnoses, gives odds, reassures falsely or cites a source we did not give it. Emergencies never go to the AI. Contact details are removed before anything is sent. No names or dates of birth are sent
- **Care records** (`src/server/care.ts`, `src/app/care-actions.ts`): symptom checks, documents, appointment reasons, notes and reviews are encrypted with `APP_ENCRYPTION_KEY`. A patient shares their record with a doctor by ticking the box when booking (this creates a care assignment), or a coordinator assigns one at `/staff/patients/[id]`. Either side can end it
- **Booking** (`src/server/booking.ts`): doctors set weekly hours at `/clinic/schedule`. Slots open from two hours ahead to four weeks. The database refuses two confirmed bookings at the same time. Accra time is treated as UTC (no daylight saving)
- **Reminders** (`src/server/reminders.ts`): 24 hours and 1 hour before by default, for both people. Each person can change the times and choose on-site, email or both at `/account/notifications#reminders`. `planReminders` runs after every booking, move, cancellation or change of preference; call it after anything new that changes an appointment. Emails are scheduled with Resend for the exact time (up to 30 days ahead) and cancelled with the appointment. On-site reminders are delivered by `runDue`: every minute while either person has a signed-in page open, whenever the site is in use, and from the daily cron, which also sends any email Resend did not accept. The minute check does not count as activity, so it never keeps someone signed in
- **Patient welcome page** (`/account`): photo, next steps, appointments and history, diagnostic updates and notes, documents with upload, basic health details, follow-ups, care team, notifications, reading
- **Clinician welcome page** (`/clinic`): photo, professional profile, today, upcoming, new bookings, completed, availability, notifications. Patient health details stay inside each record. Doctors manage, move and close visits at `/clinic/appointments`
- **Three separate areas**: patients `/account`, clinicians `/clinic`, other staff `/staff`. Sign-in sends each to their own
- **Photos** (`photos` table, `src/server/photos.ts`): cropped to a small square in the browser, which also removes location data, then sealed. They are written into the page, never served from an address. Ask only for people the viewer may already see
- **Demo accounts** (`src/server/demo.ts`): `patient@anidaso.example`, `doctor@anidaso.example` and, only where there is no real database, `manager@anidaso.example` (a clinical administrator who can edit public content, so it must never exist beside real data). The owner has the passwords; only hashes are in the code. `users.demo` keeps them apart: demo doctors are listed only for demo patients, `canOpenRecord` refuses any mix with real people, no email is sent, and their password and registration cannot be changed. With a database they are reset at each build and on the first demo sign-in of the day. They stop when `SITE_INDEXABLE` is `true` or `DEMO_ACCOUNTS` is `off`. Without a database, sign-in uses a signed pass (key made at each build) and records live in the server's memory
- **Back to top** (`src/components/back-to-top.tsx`): on every page after about one screen; moves keyboard focus too, and does not animate for people who prefer less motion
- **Notifications**: in the account, and by email when Resend is set up. They never contain clinical details
- **Guideline match** (`engine.ts`): every result shows how closely the answers match referral rules (strong, moderate, limited, none), lowered one step when key answers are missing, plus a fixed list of limits and "a doctor must confirm". It is never a percentage. The rules cite NICE NG12 and the WHO Guide to cancer early diagnosis (`nice-ng12`, `who-early-diagnosis`)
- **AI disclaimer**: `src/components/disclaimer.tsx` holds the exact wording the owner asked for: "AI can make mistakes. Predictions are not medical diagnoses and should not replace professional medical advice." It is on the symptom check, every saved result and `/how-it-works`. Do not shorten it
- **Hospital finder** (`/hospitals`, `src/server/places.ts`, `src/content/centres.ts`): device location or a typed place (Nominatim, Ghana only) finds hospitals and clinics within 15 km (8 km if the servers are busy) from OpenStreetMap (Overpass, three public servers tried in turn), with distance, ownership, emergency and cancer-care tags, phone, website and Google Maps directions. A keyless Google Maps frame shows the area. The location goes through our server once and is never stored. A fixed list shows Ghana's three radiotherapy centres and regional teaching hospitals; their distances are to the town. `OVERPASS_URL` and `NOMINATIM_URL` can point elsewhere (tests use a stand-in)
- **Health profile** (`src/content/records.ts`, `/account/profile`): symptoms, history, diagnoses, treatments, medicines, allergies, family history, test results and lifestyle, all optional free text, sealed in `profiles.health`. Needs the health-data consent (given at sign-up); withdrawing it deletes the profile. Saving tells the care team
- **Scans and documents**: kinds include MRI, CT, PET, ultrasound, X-ray, mammogram, pathology, biopsy and lab results, with date and body area. Images and PDFs open in the page (`?view=1`, sandboxed); DICOM downloads. Doctors review at `/clinic/documents/[id]`, tapping the image to place numbered, labelled marks; feedback and marks are sealed in `document_reviews` and the patient is told
- **Patient record for doctors** (`/clinic/patients/[id]`): demographics, allergy alert, health profile, symptom checks, scans with review status, consultations, notes and follow-ups. `care_assignments.last_viewed_at` drives "changed since you last opened this record"
- **Booking**: three steps (how, when, confirm) with "next available" and times grouped by part of day. The directory shows each doctor's next open time, qualifications and experience
- **Hero**: `src/components/hero-field.tsx`, a canvas of cells under a moving lens. It holds still for reduced motion and pauses off screen

## Database

`users`, `sessions`, `recovery_codes`, `auth_tokens`, `rate_limits`, `audit_log`, `specialties`, `specialty_items`, `sources`, `topics`, `topic_sources`, `glossary`, `faqs`, `practitioners`, `care_assignments`, `consents`, `contact_messages`, `search_documents`, `daily_counts`, `articles`, `article_sources`, `profiles`, `assessments`, `documents`, `clinical_notes`, `follow_ups`, `notifications`, `availability`, `appointments`, `document_reviews`, `reminders`, `reminder_prefs`, `photos`, `document_parts`, `conversations`, `messages`, `call_signals`, `content_revisions`, `site_settings`, `search_words`. Migration `0005_complete_brief` added those last seven, the edit and hide marks on content, sealed contact details, account closure and the 60 MB limit. Migration `0004_demo_reminders_photos` added those last three, `users.demo` and doctor certifications. Migration `0003_profiles_scans` added the health profile, document dates and body areas, doctor qualifications, experience and affiliations, and `last_viewed_at`. Full definitions are in `src/db/schema.ts`.

To add a cancer type, add an entry to `SPECIALTIES` and a colour theme in `globals.css`. Pages, menus and search follow from the data.

## Endpoints

| Address | Does |
| --- | --- |
| `POST /api/search` | Search and autocomplete, limited to what the person may see |
| `POST /api/assessment` | Runs a symptom check. Same-site only, 12 an hour per address |
| `GET /api/cron/reminders` | The daily run: reminders, follow-ups, housekeeping and source checks. Each reminder goes out once. Needs `Authorization: Bearer CRON_SECRET` |
| `GET /account/documents/[id]` | Downloads a document for its patient or an allowed clinician; `?view=1` shows images and PDFs in the page. Staff access is logged |
| `POST`, `PUT /api/files` | Starts, fills and finishes a large upload. Same-site only |
| `POST /api/visit/[id]` | Passes connection details between the two people in a video visit |
| `POST /api/research` | Published papers for the search page, from Europe PMC. Same-site only, 40 per 10 minutes |
| `GET /api/health` | Says whether the site and its data answer, for an uptime monitor |
| `POST /api/places` | Nearby facilities for a location. Same-site only, 30 per 10 minutes. Nothing stored |
| `POST /api/geocode` | Finds a typed place in Ghana. Same-site only, 30 per 10 minutes |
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
| Two-step sign-in | Required for staff (not the fictional demo doctor), optional for patients. Codes work once. Secrets encrypted with AES-256-GCM |
| Sessions | Random tokens stored as hashes. Staff: 20 minutes idle, 10 hours at most. Patients: 60 minutes, 72 hours |
| Guessing | Limits by account and by address. Same replies whether or not an account exists |
| XSS, CSRF, SQL injection | Content policy with a fresh nonce, same-site cookies and origin checks, parameterised queries |
| Privacy | No symptoms, searches or names in addresses or analytics |

Not in place yet: web application firewall, backups and restore test, monitoring, penetration test, encryption at rest (depends on the host).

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
| Video calls are built in, browser to browser; the doctor can still add another link | No paid provider and no recording. Replaces the choice of 25 December |
| Confidence is shown as a guideline match, not a probability | A questionnaire cannot measure the chance of cancer; showing a number would mislead |
| Hospital data from OpenStreetMap, maps and directions from Google Maps without a key | No paid key needed. Add a Google Places key later for richer details |
| Health-data consent is taken at sign-up and again only after it is withdrawn | Keeps the form short while consent stays explicit and reversible |
| Removed the numbers from the four assessment steps on the home page | Owner's request, 25 December 2026 |
| Demo passwords are given to the owner, not shown on the site | Everyone who has them shares the same demo, so uploads by strangers are kept out |
| Real and fictional people are separated in the permission check itself | A mistake in a list or an assignment can never expose a real record |
| The assistant answers from our own pages, and works without an AI key | Every answer can be traced to a source, and it is never switched off |
| Findings are quoted from the authors, not rewritten | A summary written by a computer can change what a study says |
| Studies that disagree are always shown together, with a note | People must not be misled by one side |
| Two journal databases | Europe PMC was down on the day this was built |
| Pasted medical letters are never sent to an AI or any other service | They hold personal medical details |
| The assistant explains words in a report but never what it means for the person | That is the care team's job |
| Staff edits always win over the built-in text | A new release must never undo a clinician's correction |
| Administrators' demo account only without a database | It can change public pages |
| Reminder emails are scheduled with Resend | Free Vercel timers run once a day, which cannot send a reminder 1 hour before |

## Open tasks

- Add profile photos and reminder choices to the draft privacy page when the lawyer reviews it
- Clinicians to review the nine new guides and the wording of the study labels on `/research`
- Turn the demo accounts off before real patients join (automatic at launch)

- Choose the final name. Change it in `src/content/brand.ts` and `src/app/icon.svg`
- Connect a Neon database in Vercel, with the two secrets, to open accounts
- Connect email sending (Resend) with a verified domain
- Clinicians to review all medical pages
- Lawyer to review the draft terms and privacy pages
- Register with Ghana's Data Protection Commission and complete a privacy impact assessment before real patient data
- Clinicians to approve the symptom check rules (`src/server/assess/engine.ts`) and the urgent signs on every cancer page
- Add `OPENAI_API_KEY` and `CRON_SECRET` in Vercel
- Add a relay service (`TURN_*`) for video visits on strict networks
- The first brief and its extra attachment can no longer be opened here. Ask the owner to attach them again, and check them line by line
- Have the scan viewer assessed before anyone relies on it for diagnosis
- A clinician to check the cancer centre list in `src/content/centres.ts`, and add phone numbers once confirmed
- Consider a Google Places key for opening hours and photos in the hospital finder
- Connect Search Console with `GOOGLE_SITE_VERIFICATION`

## Change log

### 27 December 2026 (second update): Research and Ask

- New Research page: evidence reports, comparisons, statistics, open trials, references for reference managers, plain and professional views
- Ask: statistics, comparisons, live definitions, published studies with the authors' conclusions, pasted letters, short or detailed answers, suggested questions, copy with sources, link to a full report
- Nine guides and 23 sources, from WHO, IARC, NCI, the American Cancer Society and journals. Radiotherapy side effects added to the treatments guide
- Fixed: "What is cancer?" and "most common cancer in Africa" had no proper answer; questions about one treatment could be answered with a passage about another
- Statistics and a research button on every cancer page. Privacy and how-it-works pages updated
- 158 database tests, the full browser walk, the demo walk and the new walk (every page at 8 widths) pass

### 27 December 2026: the rest of the original brief

- Checked the site against every brief that could be read, and built what was missing: chat assistant, secure messages, built-in video visits, DICOM scan viewer, uploads up to 60 MB, full content management with history, source checks, search by meaning, research papers, own records in search, follow-up reminders, scans waiting for feedback, emergency contact and language, account closure, automatic clean-up
- 63 more dictionary words (256)
- Fixed: the hospital map was blocked when arriving by a link; a visit in progress vanished from Upcoming; the staff patient table was too wide on phones; the database refused files over 4 MB; text on About and the overview that said finished features were still being built
- A demo content manager for the test version
- 122 database tests, the full browser walk, the demo walk and the new walk (with 399 page and width checks) pass

### 26 December 2026: demo accounts, welcome pages, reminders, back to top

- Fixed the overlap on the breast and prostate pages, where the drawing covered the introduction on tablets. Words and drawing now have their own columns. Homepage cards have wider gaps. Checked automatically at 13 widths from 320 to 1920 pixels
- Back-to-top button on every page
- Two demo accounts with sample patients, appointments, scans, reviews and notes
- Reminders 24 hours and 1 hour before an appointment, configurable, on the site and by email
- New patient and clinician welcome pages, profile photos, doctor certifications
- Schedule by day, week and month; doctors can move, close and cancel visits; availability has its own page
- The symptom check form now uses a server action; `POST /api/assessment` still works
- 71 database tests, the full browser walk (67 checks) and the demo walk (26 checks) pass

### 25 December 2026 (second update): refinements

- Breast and prostate centre cards now separate, equal-height cards
- Step numbers removed from the four assessment steps; icons instead
- AI disclaimer (exact wording) on the symptom check, results and how-it-works; guideline match, limits and doctor confirmation on every result; NICE NG12 and WHO early diagnosis guide added as sources
- Hospital finder at `/hospitals` with device location, typed places, filters, directions and Ghana's cancer centres
- Scan sharing: imaging and report types, scan date and body area, in-page viewing, doctor feedback with numbered image marks, notifications both ways
- Health profile with consent and withdrawal; doctor qualifications, experience, affiliations and registration shown publicly
- Simpler three-step booking with next available time
- Fuller patient record for doctors with allergy alert and "changed since you last opened"
- 55 database tests and the full browser walk (55 checks) pass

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
