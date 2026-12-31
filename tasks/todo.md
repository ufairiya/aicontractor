# Contractor toolkit: plan

Status: phase 1 built on 2026-12-25, waiting for review. Phases 2 to 4 not started.

## Source and scope

Reference: https://www.facebook.com/reel/2413624562797065 (47 s, Tamil).
Read from: sampled video frames, on-screen captions, and the post description. The audio was not heard.

The reel's problem: a client asks "1000 sq.ft, ground floor, roughly how much?". The contractor says
"I'll tell you tomorrow" and loses the enquiry. The kit lets them answer on the spot, in Tamil.

Decided by the user:
- Web app, mobile first
- Sold to many contractors (separate accounts and data)
- Tamil + English toggle

The reel defines feature scope only. All text, layouts and branding here are original.

## Feature inventory

| Reel item | In the app | Phase |
|---|---|---|
| Rough estimate on the spot | Quick estimate: area, floors, quality -> cost range and materials | 1 |
| Quotation format | Tamil/English quotation, PDF, WhatsApp share | 1 |
| 30 estimate calculations | Calculators: cement, sand, aggregate, steel, bricks, and so on | 2 |
| Remaining quotation/agreement formats (12 total) | Editable templates to PDF | 2 |
| Stage-wise payment schedules | Stages per project, due/paid status | 2 |
| 60 messages, 15 objection answers, 4 call scripts | Searchable library, fill in names, copy or open WhatsApp | 3 |
| 14 checklists, 148 points | Checklist runs per project | 3 |
| Site registers | Labour, material, daily log, expenses | 3 |
| 7-sheet Excel estimator and tracker | .xlsx export of estimate and project data | 3 |
| Payment for the product | Contractor subscription | 4 |

## Stack

| Part | Choice | Why |
|---|---|---|
| App | Next.js App Router, TypeScript, Tailwind | One codebase for screens and server |
| Database | PostgreSQL with Drizzle | Relational data; plain SQL migrations |
| Login | Better Auth, email + password in phase 1 | Tenant data stays in our database. SMS OTP deferred |
| PDF | HTML rendered by Chromium, bundled Noto Sans Tamil | Tested, see below |
| WhatsApp | wa.me prefilled text + phone share sheet | No Business API. wa.me carries text only, so the PDF goes as a file share or expiring link |
| Payments (phase 4) | Razorpay | Stripe is invite-only for new Indian businesses; Razorpay supports UPI Autopay |
| Hosting | Decide before launch; phase 1 runs locally | No accounts needed yet |

PDF check done 2026-12-25: a Tamil quotation page printed through Chromium and viewed as an image.
Vowel signs and conjuncts were correct and fonts were embedded.

## Data model (needs approval)

Every business table carries `org_id`.

- `organisation`: name, phone, address, GSTIN, logo, default language
- `member`: user, organisation, role (owner, staff)
- `rate_card`: per-organisation rates and thumb-rule factors
- `client`: name, phone, address
- `project`: client, site address, area, floors, status
- `estimate`: project (optional), inputs, results, rate snapshot
- `quotation`: number, client, language, status, totals, rate snapshot
- `quotation_item`: description, unit, quantity, rate, amount
- Phase 2: `document`, `project_stage`, `stage_payment`
- Phase 3: `checklist_run`, `checklist_answer`, `register_entry`
- Phase 4: `subscription`, `payment_event`

Rules:
- Money is stored as integer paise.
- A saved estimate or quotation keeps its own rates. Later rate edits never change it.
- The organisation comes from the login session, never from the request.

## Phase 1: enquiry to quotation

- [x] Scaffold app, database, lint, tests
- [x] Tamil/English dictionaries for screens and documents
- [x] Sign up, login, organisation profile
- [x] Editable rate card. Defaults labelled as sample values, not market rates
- [x] Calculation engine: pure functions, tests against hand-worked examples
- [x] Quick estimate screen
- [x] Clients and quotations with line items
- [x] Quotation PDF in both languages
- [x] WhatsApp share

Done when:
- [x] A new user goes from sign-up to "1000 sq.ft, ground floor" to a Tamil quotation PDF on a phone-size screen
- [x] Organisation A cannot read or change organisation B's data, PDF route included (automated test)
- [x] Changing a rate leaves saved quotations unchanged (automated test)
- [x] Tamil PDF checked by eye

Phases 2 to 4 each get their own checklist after phase 1 is accepted.

## Limits

- Estimates are for quantities and cost, not structural design. The app will say so.
- Agreement templates need review by a lawyer before sale.
- Tamil wording and default rates need review by a working contractor before launch.

## Open questions

1. AI features? The folder is named `aicontractor` but the reel shows none. Default: none in phase 1.
2. Pricing: subscription or one-time, and how much? Default: monthly subscription. Only blocks phase 4.
3. Change log: log hand-written code in full; list generated files (lockfile, scaffold) by name only. Default: yes.

## Review

### Phase 1, 2026-12-25

Built as planned. Evidence:
- 16 unit tests: hand-worked estimate, money, separation between businesses, rate snapshots, numbering, link expiry.
- 15 browser steps on a production build at phone size: sign-up to Tamil PDF, WhatsApp link, second business
  and logged-out visitor refused (PDF included), rate change, logo, dropped connection, oversized photo,
  share after a slow PDF, 40-item quotation, logout.
- Checked by eye: every screen on a phone, the main ones also on a desktop, the Tamil and English PDFs,
  and the 40-item PDF.

Notes:
- The local database runs from the project folder on port 5433, because the system one needs root.
- `project` exists in the schema but has no screen until phase 2.
- One login belongs to one business. Staff invitations are not built.
- Changing the language of a saved quotation does not translate text already in it.
- A saved quotation keeps its rates and totals. Client and business details are read live, so editing them
  changes the PDF of older quotations too.
- Chromium makes the PDFs without its own sandbox (Playwright's default). Scripts and network are off in
  that page. Revisit before public hosting, because it also reads uploaded logos.
- Sharing the PDF as a file (phone share sheet) was not tested on a real phone. It needs HTTPS.

Needed before real use:
- Real default rates and a Tamil wording check by a working contractor
- Email service for password reset and email confirmation
- Hosting: done 2026-12-31, Vercel and Neon (Singapore). See `README.md`.
