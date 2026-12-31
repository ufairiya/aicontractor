# Kanakku (working name)

Mobile web app for building contractors. Enter the built-up area at the client's house, get a rough
cost and materials, make a quotation in Tamil or English, and send it on WhatsApp.

The plan and progress are in `tasks/todo.md`. Every change is in `CHANGELOG.md`.

## Run it

Needs Node 22+ and the PostgreSQL programs (`initdb`, `pg_ctl`). No root and no accounts.

    npm install
    npx playwright install chromium   # used to make PDFs; skip if already installed
    cp .env.example .env.local        # then fill in BETTER_AUTH_SECRET
    npm run db                        # private database in .pgdata, port 5433
    npm run db:migrate
    npm run dev                       # http://localhost:3000

`npm run db:stop` stops the database.

## Check it

    npm test            # calculations, money, and separation between businesses
    npm run test:e2e    # whole flow in a phone-size browser, on a production build
    npm run typecheck
    npm run lint

`test:e2e` saves screenshots and sample PDFs in `test-results/`.

## Where things are

| Path | What |
|---|---|
| `src/lib/estimate.ts` | Estimate calculation, no UI or database |
| `src/lib/rates.ts` | Sample rates and thumb rules |
| `src/i18n/ta.ts`, `en.ts` | All wording, for screens and documents |
| `src/server/data.ts` | All reads and writes; every one is limited to one business |
| `src/server/session.ts` | Finds the business from the login |
| `src/server/pdf/` | Quotation layout and PDF |
| `src/db/schema.ts` | Tables |

## Live site

https://aicontractor.vercel.app, on Vercel with a Neon database, both in Singapore. Every push to `main` goes live.

- Settings (`DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`) are on Vercel, for production only.
- Pushing does not change the database. When there is a new migration, run it before you push:
  `DATABASE_URL=<DATABASE_URL_UNPOOLED from Vercel> npm run db:migrate`
- `vercel link` and `vercel env pull` write to `.env.local`. Pull to another file, or local work may use the live database.
- PDFs use `@sparticuz/chromium` on Vercel and Playwright's Chromium everywhere else.

## Before real use

- Replace the sample rates. They are not market rates.
- Add an email service. Until then there is no password reset or email check.
- Set `BETTER_AUTH_URL` to the public HTTPS address. Links sent to clients use it.
