# Changelog

## 2026-12-31: deploy to Vercel

Line numbers in "original" are from commit `e7f6f84`. In the diffs, `-` is deleted code, `+` is added code, and
`@@ -N` is the original line number.

### .vercelignore (new file)

```
# The CLI uploads the working folder, so local data and tools are listed here.
/.pgdata
/.next
/node_modules
/test-results
/.code-review-graph
/.claude
.env*
!.env.example
```

### vercel.json (new file)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["sin1"]
}
```

### src/server/pdf/render.ts

Original lines 30-33 replaced. Uses a bundled Chromium on Vercel. Requests that arrive together now share one browser launch.

````diff
@@ -30,4 +30,24 @@ const store = globalThis as unknown as { browser?: Promise<Browser>; fontCss?: P
-async function getBrowser() {
-  const current = await store.browser?.catch(() => undefined);
-  if (current?.isConnected()) return current;
-  store.browser = chromium.launch();
+async function launch() {
+  if (!process.env.VERCEL) return chromium.launch();
+  // Vercel has no browser installed. This package carries one and unpacks it to /tmp.
+  const { default: bundled } = await import("@sparticuz/chromium");
+  bundled.setGraphicsMode = false;
+  return chromium.launch({
+    executablePath: await bundled.executablePath(),
+    // Only what a small server needs. The package's own list also turns off web security.
+    args: ["--no-zygote", "--in-process-gpu", "--disable-webgl", "--font-render-hinting=none"],
+  });
+}
+
+function getBrowser() {
+  // Set before any await, so requests that arrive together share one launch.
+  store.browser ??= launch().then(
+    (browser) => {
+      browser.once("disconnected", () => (store.browser = undefined));
+      return browser;
+    },
+    (error) => {
+      store.browser = undefined;
+      throw error;
+    },
+  );
````

### src/db/index.ts

Original line 9 replaced. A dropped idle connection no longer stops the server.

````diff
@@ -9 +9,8 @@ const store = globalThis as unknown as { pool?: Pool };
-const pool = (store.pool ??= new Pool({ connectionString: env.DATABASE_URL }));
+const pool = (store.pool ??= createPool());
+
+function createPool() {
+  const pool = new Pool({ connectionString: env.DATABASE_URL });
+  // A hosted database closes idle connections. Without a listener that would stop the whole process.
+  pool.on("error", (error) => console.warn("Idle database connection closed:", error.message));
+  return pool;
+}
````

### next.config.ts

Lines added after original line 2, and original line 7 replaced. Ships the Chromium files and Playwright's `browsers.json` with the two
PDF routes. The first deployment lacked `browsers.json`, so both routes returned 500.

````diff
@@ -2,0 +3,3 @@ import type { NextConfig } from "next";
+// Read at run time, so the build cannot find them by itself.
+const pdfFiles = ["./node_modules/@sparticuz/chromium/bin/*", "./node_modules/playwright-core/browsers.json"];
+
@@ -7 +10,5 @@ const nextConfig: NextConfig = {
-  outputFileTracingIncludes: { "/**": ["./node_modules/@fontsource/noto-sans*/files/*-{400,700}-normal.woff2"] },
+  outputFileTracingIncludes: {
+    "/**": ["./node_modules/@fontsource/noto-sans*/files/*-{400,700}-normal.woff2"],
+    "/app/quotations/*/pdf": pdfFiles,
+    "/s/*": pdfFiles,
+  },
````

### package.json

Added after original line 21.

````diff
@@ -21,0 +22 @@
+    "@sparticuz/chromium": "158.0.1",
````

### README.md

Added before original line 42.

````diff
@@ -41,0 +42,10 @@ Needs Node 22+ and the PostgreSQL programs (`initdb`, `pg_ctl`). No root and no
+## Live site
+
+https://aicontractor.vercel.app, on Vercel with a Neon database, both in Singapore. Every push to `main` goes live.
+
+- Settings (`DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`) are on Vercel, for production only.
+- Pushing does not change the database. When there is a new migration, run it before you push:
+  `DATABASE_URL=<DATABASE_URL_UNPOOLED from Vercel> npm run db:migrate`
+- `vercel link` and `vercel env pull` write to `.env.local`. Pull to another file, or local work may use the live database.
+- PDFs use `@sparticuz/chromium` on Vercel and Playwright's Chromium everywhere else.
+
````

### tasks/todo.md

Original line 129 changed.

````diff
@@ -129 +129 @@ Needed before real use:
-- Hosting decision
+- Hosting: done 2026-12-31, Vercel and Neon (Singapore). See `README.md`.
````

### Generated files (listed by name only)

- `package-lock.json` (npm)

## 2026-12-25: phase 1, enquiry to quotation

The project started from create-next-app 16.5.3. Files not marked otherwise are new.

### Changed from the create-next-app version (full new content is below)

- `next.config.ts`: deleted lines 5-6, `cacheComponents: true,` and `partialPrefetching: true,`. Every page depends on login and language, so page caching is off. Added security headers and PDF font files.
- `src/app/layout.tsx`: replaced lines 1-29. The Geist fonts and sample title were removed.
- `src/app/globals.css`: replaced lines 1-26. Kept `@import "tailwindcss";`.
- `package.json`: added scripts, dependencies and `engines`. `@types/node` changed from `^20` to `^22`.
- `.gitignore`: added lines at the end, from `!.env.example` down.

### Deleted from create-next-app

- `src/app/page.tsx` (sample page, replaced), `README.md` (sample, replaced), `public/*.svg` (sample icons).

### Generated files (listed by name only)

- `AGENTS.md` (create-next-app)
- `eslint.config.mjs` (create-next-app)
- `next-env.d.ts` (Next.js)
- `package-lock.json` (npm)
- `tsconfig.json` (create-next-app)
- `drizzle/0000_init.sql` (drizzle-kit)
- `drizzle/meta/0000_snapshot.json` (drizzle-kit)
- `drizzle/meta/_journal.json` (drizzle-kit)
- `src/app/favicon.ico` (create-next-app)
- `.env.local`: local settings with a generated secret. Contents not logged. Ignored by git.

### tasks/todo.md

- Added: the plan (105 lines).
- Changed: line 3, was `Status: WAITING FOR APPROVAL. No application code written yet.`, now:

      Status: phase 1 built on 2026-12-25, waiting for review. Phases 2 to 4 not started.

- Changed: phase 1 checkboxes from `[ ]` to `[x]`.
- Deleted: `(filled in after each phase)`, original line 105.
- Added: the review, lines 105-129.

### .env.example

Added: lines 1-5.

````
# Copy to .env.local
DATABASE_URL=postgres://app@127.0.0.1:5433/aicontractor
BETTER_AUTH_URL=http://localhost:3000
# Generate with: openssl rand -base64 32
BETTER_AUTH_SECRET=
````

### .gitignore

Added: lines 1-53. See the create-next-app notes above.

````
# See https://help.github.com/articles/ignoring-files/ for more about ignoring files.

# dependencies
/node_modules
/.pnp
.pnp.*
.yarn/*
!.yarn/patches
!.yarn/plugins
!.yarn/releases
!.yarn/versions

# testing
/coverage

# next.js
/.next/
/out/

# production
/build

# misc
.DS_Store
*.pem

# debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*
.pnpm-debug.log*

# env files (can opt-in for committing if needed)
.env*

# vercel
.vercel

# typescript
*.tsbuildinfo
next-env.d.ts

!.env.example

# local database
/.pgdata/

# local tools
/.code-review-graph/
/.claude/settings.local.json

# browser test output
/test-results/
````

### README.md

Added: lines 1-46. See the create-next-app notes above.

````markdown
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

## Before real use

- Replace the sample rates. They are not market rates.
- Add an email service. Until then there is no password reset or email check.
- Set `BETTER_AUTH_URL` to the public HTTPS address. Links sent to clients use it.
````

### drizzle.config.ts

Added: lines 1-14.

````ts
import { defineConfig } from "drizzle-kit";

try {
  process.loadEnvFile(".env.local");
} catch {
  // No local file: the variables come from the environment.
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
````

### next.config.ts

Added: lines 1-28. See the create-next-app notes above.

````ts
import type { NextConfig } from "next";

// Every page depends on the login and the language cookie, so page caching is left off.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The PDF code reads these at run time, so they must ship with the server build.
  outputFileTracingIncludes: { "/**": ["./node_modules/@fontsource/noto-sans*/files/*-{400,700}-normal.woff2"] },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
````

### package.json

Added: lines 1-50. See the create-next-app notes above.

````json
{
  "name": "aicontractor",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "db": "scripts/db.sh start",
    "db:stop": "scripts/db.sh stop",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate",
    "test": "vitest run",
    "typecheck": "next typegen && tsc --noEmit",
    "test:e2e": "scripts/e2e.sh"
  },
  "dependencies": {
    "@fontsource-variable/anek-tamil": "^5.3.1",
    "@fontsource/noto-sans": "^5.3.1",
    "@fontsource/noto-sans-tamil": "^5.3.1",
    "better-auth": "^1.7.32",
    "drizzle-orm": "^0.45.4",
    "next": "16.5.3",
    "pg": "^8.23.1",
    "playwright": "^1.66.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "server-only": "^0.0.1",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@electric-sql/pglite": "^0.6.4",
    "@tailwindcss/turbopack": "4.3.3",
    "@types/node": "^22.20.8",
    "@types/pg": "^8.23.1",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "drizzle-kit": "^0.31.11",
    "eslint": "^10",
    "eslint-config-next": "16.5.3",
    "tailwindcss": "4.3.3",
    "tsx": "^4.23.16",
    "typescript": "^5",
    "vitest": "^5.1.2"
  },
  "engines": {
    "node": ">=22"
  }
}
````

### vitest.config.mts

Added: lines 1-13.

````ts
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // Next.js supplies this marker module at build time. Tests do not need it.
      "server-only": path.resolve(import.meta.dirname, "tests/empty.ts"),
    },
  },
  test: { include: ["tests/unit/**/*.test.ts"] },
});
````

### vitest.e2e.config.mts

Added: lines 1-6.

````ts
import { defineConfig } from "vitest/config";

// One story in one browser: the steps build on each other, so stop at the first failure.
export default defineConfig({
  test: { include: ["tests/e2e/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 30_000, bail: 1 },
});
````

### scripts/db.sh

Added: lines 1-30.

````bash
#!/usr/bin/env bash
# Private PostgreSQL for local development. Needs no root and does not touch the system cluster.
# Usage: scripts/db.sh start | stop | status
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
data="$root/.pgdata"
port="${DB_PORT:-5433}"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"

case "${1:-}" in
  start)
    if [ ! -d "$data" ]; then
      "$bin/initdb" -D "$data" -U app -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
    fi
    if ! "$bin/pg_ctl" -D "$data" status >/dev/null; then
      # Listens on this machine only.
      "$bin/pg_ctl" -D "$data" -l "$data/server.log" -w \
        -o "-p $port -c listen_addresses=127.0.0.1 -c unix_socket_directories=$data" start >/dev/null
    fi
    if ! "$bin/psql" -h 127.0.0.1 -p "$port" -U app -d postgres -tAc \
      "select 1 from pg_database where datname='aicontractor'" | grep -q 1; then
      "$bin/createdb" -h 127.0.0.1 -p "$port" -U app aicontractor
    fi
    echo "Database ready: postgres://app@127.0.0.1:$port/aicontractor"
    ;;
  stop) "$bin/pg_ctl" -D "$data" -m fast stop ;;
  status) "$bin/pg_ctl" -D "$data" status ;;
  *) echo "Usage: scripts/db.sh start | stop | status" >&2; exit 1 ;;
esac
````

### scripts/e2e.sh

Added: lines 1-26.

````bash
#!/usr/bin/env bash
# Runs the browser tests against a production build and a throwaway database.
set -euo pipefail
cd "$(dirname "$0")/.."

scripts/db.sh start
db_port="${DB_PORT:-5433}"
port="${E2E_PORT:-3199}"
name="aicontractor_e2e"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"
export DATABASE_URL="postgres://app@127.0.0.1:$db_port/$name"
export BETTER_AUTH_URL="http://localhost:$port"
export BETTER_AUTH_SECRET="e2e-only-secret-e2e-only-secret-e2e"

"$bin/dropdb" --if-exists -h 127.0.0.1 -p "$db_port" -U app "$name"
"$bin/createdb" -h 127.0.0.1 -p "$db_port" -U app "$name"
node_modules/.bin/drizzle-kit migrate >/dev/null
[ "${SKIP_BUILD:-}" ] || node_modules/.bin/next build

node node_modules/next/dist/bin/next start -p "$port" > .next/e2e-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
curl -s --retry 30 --retry-connrefused --retry-delay 1 -o /dev/null "$BETTER_AUTH_URL"

E2E_URL="$BETTER_AUTH_URL" node_modules/.bin/vitest run --config vitest.e2e.config.mts
if grep -iE "error|unhandled" .next/e2e-server.log; then echo "Server logged errors"; exit 1; fi
````

### src/app/error.tsx

Added: lines 1-18.

````tsx
"use client";

import { useEffect } from "react";
import { useT } from "@/i18n/client";

/** Shown when a page itself fails to load. Forms handle their own errors. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  useEffect(() => console.error(error), [error]);
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-16">
      <h1 className="text-2xl">{t.common.pageError}</h1>
      <button type="button" className="btn-main" onClick={() => retry()}>
        {t.common.tryAgain}
      </button>
    </main>
  );
}
````

### src/app/globals.css

Added: lines 1-92. See the create-next-app notes above.

````css
@import "tailwindcss";
@import "@fontsource-variable/anek-tamil/standard.css";

/* Colours come from a Tamil Nadu site: wet cement, blue tarpaulin, and the yellow of a
   measuring tape. The yellow is used only on the tape. */
@theme {
  --color-*: initial;
  --color-white: #ffffff;
  --color-cement: #e6eaeb;
  --color-cement-deep: #d3dadc;
  --color-line: #a9b5b9;
  --color-ink: #16262e;
  --color-muted: #4b5d65;
  --color-tarp: #0b4f9e;
  --color-tarp-deep: #083c79;
  --color-tarp-pale: #dce8f5;
  --color-tape: #ffc91f;
  --color-stop: #a8261c;
  --font-sans: "Anek Tamil Variable", "Noto Sans Tamil", sans-serif;
}

@layer base {
  html {
    background: var(--color-cement);
    color: var(--color-ink);
    font-size: 17px;
    line-height: 1.5;
  }
  h1,
  h2 {
    font-weight: 700;
    line-height: 1.25;
    text-wrap: balance;
  }
  :focus-visible {
    outline: 3px solid var(--color-tarp);
    outline-offset: 2px;
  }
  button:not(:disabled),
  select {
    cursor: pointer;
  }
}

@layer components {
  .btn-main,
  .btn-plain {
    @apply inline-flex min-h-12 items-center justify-center rounded-md px-5 py-2 text-center font-semibold;
  }
  .btn-main {
    @apply bg-tarp text-white hover:bg-tarp-deep disabled:opacity-60;
  }
  .btn-plain {
    @apply border-2 border-tarp bg-white text-tarp hover:bg-tarp-pale disabled:opacity-60;
  }
  .link {
    @apply font-semibold text-tarp underline underline-offset-4 hover:text-tarp-deep;
  }
  .field {
    @apply block min-h-12 w-full rounded-md border border-line bg-white px-3 py-2;
  }
  .label {
    @apply mb-1 block font-medium;
  }
  .panel {
    @apply rounded-lg bg-white p-4 sm:p-6;
  }
}

/* The measuring tape. 10px of tape is one 50 sq.ft step. */
.tape {
  overflow-x: scroll;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  background: var(--color-tape);
  cursor: grab;
}
.tape::-webkit-scrollbar {
  display: none;
}
.tape-marks {
  position: relative;
  height: 100%;
  background-image:
    /* The tape starts at 100 sq.ft, so the 500 mark is 80px in. */
    repeating-linear-gradient(90deg, transparent 0 80px, var(--color-ink) 80px 82px, transparent 82px 100px),
    repeating-linear-gradient(90deg, var(--color-ink) 0 1px, transparent 1px 10px);
  background-size:
    100% 28px,
    100% 14px;
  background-repeat: no-repeat;
}
````

### src/app/layout.tsx

Added: lines 1-23. See the create-next-app notes above.

````tsx
import type { Metadata, Viewport } from "next";
import { LocaleProvider } from "@/i18n/client";
import { getLocale, getT } from "@/i18n/server";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: { default: APP_NAME, template: `%s, ${APP_NAME}` }, description: t.landing.lead };
}

export const viewport: Viewport = { themeColor: "#0b4f9e" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
````

### src/app/not-found.tsx

Added: lines 1-15.

````tsx
import Link from "next/link";
import { getT } from "@/i18n/server";
import { APP_NAME } from "@/lib/config";

export default async function NotFound() {
  const t = await getT();
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-16">
      <h1 className="text-2xl">{t.errors.notFound}</h1>
      <Link href="/" className="link">
        {APP_NAME}
      </Link>
    </main>
  );
}
````

### src/app/page.tsx

Added: lines 1-21. See the create-next-app notes above.

````tsx
import { redirect } from "next/navigation";
import { Estimator } from "@/components/estimator";
import { Header } from "@/components/header";
import { getT } from "@/i18n/server";
import { SAMPLE_RATES } from "@/lib/rates";
import { getUser } from "@/server/session";

export default async function LandingPage() {
  if (await getUser()) redirect("/app");
  const t = await getT();
  return (
    <>
      <Header home="/" />
      <main className="mx-auto max-w-5xl px-4 pt-4 pb-16">
        <h1 className="max-w-3xl text-3xl sm:text-5xl">{t.landing.title}</h1>
        <p className="mt-3 mb-8 max-w-2xl text-lg text-muted">{t.landing.lead}</p>
        <Estimator rates={SAMPLE_RATES} sample signedIn={false} />
      </main>
    </>
  );
}
````

### src/app/(auth)/layout.tsx

Added: lines 1-13.

````tsx
import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { getUser } from "@/server/session";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/app");
  return (
    <>
      <Header home="/" />
      <main className="mx-auto max-w-md px-4 py-8">{children}</main>
    </>
  );
}
````

### src/app/(auth)/login/page.tsx

Added: lines 1-5.

````tsx
import { AuthForm } from "@/components/auth-form";

export default function Page() {
  return <AuthForm mode="login" />;
}
````

### src/app/(auth)/signup/page.tsx

Added: lines 1-5.

````tsx
import { AuthForm } from "@/components/auth-form";

export default function Page() {
  return <AuthForm mode="signup" />;
}
````

### src/app/api/auth/[...all]/route.ts

Added: lines 1-4.

````ts
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";

export const { GET, POST } = toNextJsHandler(auth);
````

### src/app/app/layout.tsx

Added: lines 1-15.

````tsx
import { Header } from "@/components/header";
import { Nav } from "@/components/nav";
import { requireOrg } from "@/server/session";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  await requireOrg();
  return (
    <>
      <Header home="/app">
        <Nav />
      </Header>
      <main className="mx-auto max-w-5xl px-4 pt-4 pb-28 sm:pb-16">{children}</main>
    </>
  );
}
````

### src/app/app/page.tsx

Added: lines 1-16.

````tsx
import { Estimator } from "@/components/estimator";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { getRateCard } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function EstimatePage() {
  const org = await requireOrg();
  const [t, card] = await Promise.all([getT(), getRateCard(db, org.id)]);
  return (
    <>
      <h1 className="mb-5 text-2xl">{t.estimate.title}</h1>
      <Estimator rates={card.values} sample={!card.customised} signedIn />
    </>
  );
}
````

### src/app/app/clients/page.tsx

Added: lines 1-38.

````tsx
import { ClientForm } from "@/components/client-form";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { listClients } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function ClientsPage() {
  const org = await requireOrg();
  const [t, clients] = await Promise.all([getT(), listClients(db, org.id)]);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl">{t.clients.title}</h1>
      {clients.length === 0 ? (
        <p>{t.clients.empty}</p>
      ) : (
        <ul className="overflow-hidden rounded-lg bg-white">
          {clients.map((client) => (
            <li key={client.id} className="border-b border-line last:border-0">
              <details>
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-4 py-2">
                  <span className="font-semibold">{client.name}</span>
                  <span className="text-muted">{client.phone}</span>
                </summary>
                <div className="px-4 pt-2 pb-5">
                  <ClientForm client={client} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <section className="panel max-w-xl space-y-4">
        <h2 className="text-lg">{t.clients.add}</h2>
        <ClientForm />
      </section>
    </div>
  );
}
````

### src/app/app/quotations/page.tsx

Added: lines 1-49.

````tsx
import Link from "next/link";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { formatRupees } from "@/lib/money";
import { listQuotations } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function QuotationsPage() {
  const org = await requireOrg();
  const [t, quotations] = await Promise.all([getT(), listQuotations(db, org.id)]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">{t.quotations.title}</h1>
        {quotations.length > 0 && (
          <Link href="/app/quotations/new" className="btn-main">
            {t.quotations.new}
          </Link>
        )}
      </div>
      {quotations.length === 0 ? (
        <div className="space-y-4">
          <p>{t.quotations.empty}</p>
          <Link href="/app" className="btn-main">
            {t.quotations.startEstimate}
          </Link>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-lg bg-white">
          {quotations.map((q) => (
            <li key={q.id} className="border-b border-line last:border-0">
              <Link
                href={`/app/quotations/${q.id}`}
                className="grid grid-cols-[1fr_auto] gap-x-4 px-4 py-3 hover:bg-tarp-pale"
              >
                <span className="font-semibold">{q.clientName}</span>
                <span className="text-right font-semibold">{formatRupees(q.totalPaise)}</span>
                <span className="text-muted">
                  {q.number}. {q.subject}
                </span>
                <span className="text-right text-muted">{t.quotations.statuses[q.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
````

### src/app/app/quotations/[id]/load.ts

Added: lines 1-14.

````ts
import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { getQuotation } from "@/server/data";
import { requireOrg } from "@/server/session";

/** The quotation in the address, or a 404 if it is not this organisation's. */
export async function loadQuotation(params: Promise<{ id: string }>) {
  const org = await requireOrg();
  const id = z.uuid().safeParse((await params).id);
  const full = id.success ? await getQuotation(db, org.id, id.data) : null;
  return full ?? notFound();
}
````

### src/app/app/quotations/[id]/page.tsx

Added: lines 1-97.

````tsx
import Link from "next/link";
import { SharePdfButton } from "@/components/share-pdf";
import { getDictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { formatNumber, formatRupees } from "@/lib/money";
import { QUOTATION_STATUSES } from "@/lib/validation";
import { changeStatus, sendOnWhatsApp } from "@/server/actions";
import { loadQuotation } from "./load";

export default async function QuotationPage({ params }: PageProps<"/app/quotations/[id]">) {
  const [t, { quotation, client, items }] = await Promise.all([getT(), loadQuotation(params)]);
  const units = getDictionary(quotation.language).units;
  const base = `/app/quotations/${quotation.id}`;
  const locked = quotation.status === "accepted";

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <section className="panel space-y-4">
        <div>
          <h1 className="text-2xl">{t.quotations.number(quotation.number)}</h1>
          <p className="text-lg font-semibold">{client.name}</p>
          <p className="text-muted">{quotation.subject}</p>
        </div>
        <ul>
          {items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 border-b border-line py-3">
              <span>
                <span className="block whitespace-pre-line">{item.description}</span>
                <span className="text-muted">
                  {formatNumber(Number(item.quantity))} {units[item.unit]} × {formatRupees(item.ratePaise)}
                </span>
              </span>
              <span className="shrink-0">{formatRupees(item.amountPaise)}</span>
            </li>
          ))}
        </ul>
        <dl className="ml-auto max-w-sm space-y-1">
          {quotation.gstPercent > 0 && (
            <>
              <div className="flex justify-between">
                <dt>{t.quotations.subtotal}</dt>
                <dd>{formatRupees(quotation.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>{t.quotations.gstAmount(quotation.gstPercent)}</dt>
                <dd>{formatRupees(quotation.gstPaise)}</dd>
              </div>
            </>
          )}
          <div className="flex justify-between text-xl font-bold">
            <dt>{t.quotations.total}</dt>
            <dd data-testid="total">{formatRupees(quotation.totalPaise)}</dd>
          </div>
        </dl>
        {quotation.notes && (
          <div>
            <h2 className="text-base">{t.quotations.notes}</h2>
            <p className="whitespace-pre-line text-muted">{quotation.notes}</p>
          </div>
        )}
      </section>

      <aside className="space-y-3">
        <form action={sendOnWhatsApp.bind(null, quotation.id)}>
          <button className="btn-main w-full">{t.quotations.sendWhatsApp}</button>
        </form>
        <p className="text-sm text-muted">{t.quotations.linkNote}</p>
        <SharePdfButton url={`${base}/pdf`} fileName={`quotation-${quotation.number}.pdf`} />
        <a href={`${base}/pdf`} target="_blank" className="btn-plain w-full">
          {t.quotations.openPdf}
        </a>
        <form action={changeStatus.bind(null, quotation.id)} className="pt-3">
          <label>
            <span className="label">{t.quotations.status}</span>
            <span className="flex gap-2">
              <select key={quotation.status} name="status" defaultValue={quotation.status} className="field">
                {QUOTATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t.quotations.statuses[status]}
                  </option>
                ))}
              </select>
              <button className="btn-plain">{t.common.save}</button>
            </span>
          </label>
        </form>
        {locked ? (
          <p className="text-muted">{t.quotations.acceptedLocked}</p>
        ) : (
          <Link href={`${base}/edit`} className="link inline-flex min-h-11 items-center">
            {t.quotations.editTitle}
          </Link>
        )}
      </aside>
    </div>
  );
}
````

### src/app/app/quotations/[id]/edit/page.tsx

Added: lines 1-37.

````tsx
import { redirect } from "next/navigation";
import { QuotationForm } from "@/components/quotation-form";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { paiseToInput } from "@/lib/money";
import { listClients } from "@/server/data";
import { loadQuotation } from "../load";

export default async function EditQuotationPage({ params }: PageProps<"/app/quotations/[id]/edit">) {
  const { quotation, items } = await loadQuotation(params);
  if (quotation.status === "accepted") redirect(`/app/quotations/${quotation.id}`);
  const [t, clients] = await Promise.all([getT(), listClients(db, quotation.orgId)]);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl">{t.quotations.editTitle}</h1>
      <QuotationForm
        clients={clients.map(({ id, name }) => ({ id, name }))}
        draft={{
          // Listed one by one so nothing private, such as the share token, reaches the browser.
          id: quotation.id,
          estimateId: quotation.estimateId,
          clientId: quotation.clientId,
          language: quotation.language,
          subject: quotation.subject,
          notes: quotation.notes,
          gstPercent: quotation.gstPercent,
          items: items.map((item) => ({
            description: item.description,
            unit: item.unit,
            quantity: String(Number(item.quantity)),
            rate: paiseToInput(item.ratePaise),
          })),
        }}
      />
    </div>
  );
}
````

### src/app/app/quotations/[id]/pdf/route.ts

Added: lines 1-13.

````ts
import { z } from "zod";
import { db } from "@/db";
import { getQuotation } from "@/server/data";
import { quotationPdfResponse } from "@/server/pdf/render";
import { requireOrg } from "@/server/session";

export async function GET(_: Request, { params }: RouteContext<"/app/quotations/[id]/pdf">) {
  const org = await requireOrg();
  const id = z.uuid().safeParse((await params).id);
  const quotation = id.success ? await getQuotation(db, org.id, id.data) : null;
  if (!quotation) return new Response("Not found", { status: 404 });
  return quotationPdfResponse(quotation);
}
````

### src/app/app/quotations/new/page.tsx

Added: lines 1-63.

````tsx
import { notFound } from "next/navigation";
import { z } from "zod";
import { QuotationForm, type DocumentText } from "@/components/quotation-form";
import { db } from "@/db";
import { getDictionary } from "@/i18n";
import { getT } from "@/i18n/server";
import { formatNumber, paiseToInput } from "@/lib/money";
import type { Locale } from "@/lib/validation";
import { getEstimate, listClients } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function NewQuotationPage({ searchParams }: PageProps<"/app/quotations/new">) {
  const org = await requireOrg();
  const param = (await searchParams).estimate;
  const estimateId = param === undefined ? null : z.uuid().safeParse(param).data;
  if (estimateId === undefined) notFound();
  const [t, clients, estimate] = await Promise.all([
    getT(),
    listClients(db, org.id),
    estimateId ? getEstimate(db, org.id, estimateId) : null,
  ]);
  if (estimateId && !estimate) notFound();

  const textIn = (locale: Locale): DocumentText => {
    const d = getDictionary(locale);
    if (!estimate) return { subject: "", notes: d.doc.defaultTerms, firstItem: "" };
    const { floors, quality } = estimate.input;
    return {
      subject: d.doc.defaultSubject(formatNumber(estimate.result.totalArea), d.estimate.floorNames[floors - 1]),
      notes: d.doc.defaultTerms,
      firstItem: d.doc.defaultItem(d.estimate.qualities[quality]),
    };
  };
  const suggested = { ta: textIn("ta"), en: textIn("en") };
  const text = suggested[org.language];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl">{t.quotations.new}</h1>
      <QuotationForm
        clients={clients.map(({ id, name }) => ({ id, name }))}
        suggested={suggested}
        draft={{
          id: null,
          estimateId,
          clientId: null,
          language: org.language,
          subject: text.subject,
          notes: text.notes,
          gstPercent: 0,
          items: [
            {
              description: text.firstItem,
              unit: "sqft",
              quantity: estimate ? String(estimate.result.totalArea) : "",
              rate: estimate ? paiseToInput(estimate.rates.costPerSqft[estimate.input.quality]) : "",
            },
          ],
        }}
      />
    </div>
  );
}
````

### src/app/app/settings/page.tsx

Added: lines 1-58.

````tsx
import { ActionForm, TextField } from "@/components/form";
import { RatesForm } from "@/components/rates-form";
import { SignOutButton } from "@/components/sign-out";
import { db } from "@/db";
import { getT } from "@/i18n/server";
import { saveProfile } from "@/server/actions";
import { getRateCard } from "@/server/data";
import { requireOrg } from "@/server/session";

export default async function SettingsPage() {
  const org = await requireOrg();
  const [t, card] = await Promise.all([getT(), getRateCard(db, org.id)]);
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <section className="panel space-y-4">
        <h1 className="text-2xl">{t.rates.title}</h1>
        {!card.customised && <p className="border-l-4 border-stop pl-3">{t.rates.warning}</p>}
        <RatesForm rates={card.values} />
      </section>
      <div className="space-y-6">
        <section className="panel space-y-4">
          <h2 className="text-2xl">{t.profile.title}</h2>
          <ActionForm action={saveProfile} submitLabel={t.common.save}>
            <TextField label={t.profile.name} name="name" defaultValue={org.name} maxLength={120} />
            <TextField label={t.profile.phone} name="phone" type="tel" defaultValue={org.phone} />
            <TextField label={t.profile.address} name="address" defaultValue={org.address} optional multiline />
            <TextField label={t.profile.gstin} name="gstin" defaultValue={org.gstin} optional maxLength={15} />
            <label className="block">
              <span className="label">{t.profile.language}</span>
              <select name="language" defaultValue={org.language} className="field">
                <option value="ta">தமிழ்</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="block">
              <span className="label">
                {t.profile.logo} <span className="font-normal text-muted">({t.common.optional})</span>
              </span>
              <input type="file" name="logo" accept="image/png,image/jpeg" className="w-full" />
              <span className="mt-1 block text-sm text-muted">{t.profile.logoHint}</span>
            </label>
            {org.logo && (
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- small data: URL, nothing to optimise */}
                <img src={org.logo} alt={t.profile.logo} className="max-h-16 max-w-32" />
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" name="removeLogo" className="size-5" />
                  {t.profile.removeLogo}
                </label>
              </div>
            )}
          </ActionForm>
        </section>
        <SignOutButton />
      </div>
    </div>
  );
}
````

### src/app/s/[token]/route.ts

Added: lines 1-17.

````ts
import { db } from "@/db";
import { getDictionary } from "@/i18n";
import { getSharedQuotation } from "@/server/data";
import { quotationPdfResponse } from "@/server/pdf/render";

/** Opened by the contractor's client from WhatsApp, without login. */
export async function GET(_: Request, { params }: RouteContext<"/s/[token]">) {
  const quotation = await getSharedQuotation(db, (await params).token);
  if (!quotation) {
    const message = `${getDictionary("ta").errors.linkExpired}\n\n${getDictionary("en").errors.linkExpired}`;
    return new Response(message, {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
    });
  }
  return quotationPdfResponse(quotation);
}
````

### src/app/setup/page.tsx

Added: lines 1-25.

````tsx
import { redirect } from "next/navigation";
import { ActionForm, TextField } from "@/components/form";
import { Header } from "@/components/header";
import { getT } from "@/i18n/server";
import { setupOrganisation } from "@/server/actions";
import { getMembership, getUser } from "@/server/session";

export default async function SetupPage() {
  if (!(await getUser())) redirect("/login");
  if (await getMembership()) redirect("/app");
  const t = await getT();
  return (
    <>
      <Header home="/setup" />
      <main className="mx-auto max-w-md space-y-5 px-4 py-8">
        <h1 className="text-3xl">{t.setup.title}</h1>
        <p>{t.setup.lead}</p>
        <ActionForm action={setupOrganisation} submitLabel={t.setup.submit}>
          <TextField label={t.profile.name} name="name" autoComplete="organization" maxLength={120} />
          <TextField label={t.profile.phone} name="phone" type="tel" inputMode="tel" autoComplete="tel" />
        </ActionForm>
      </main>
    </>
  );
}
````

### src/components/auth-form.tsx

Added: lines 1-80.

````tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ErrorKey } from "@/i18n";
import { useT } from "@/i18n/client";
import { authClient } from "@/lib/auth-client";
import { FormError, TextField } from "./form";

function errorKey(error: { code?: string; status?: number }): ErrorKey {
  if (error.status === 429) return "tooMany";
  if (error.code?.startsWith("USER_ALREADY_EXISTS")) return "emailTaken";
  if (error.code === "PASSWORD_TOO_SHORT") return "passwordShort";
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "credentials";
  return error.status === 400 ? "invalid" : "unexpected";
}

/** Goes through the Better Auth endpoint, which limits repeated attempts. */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<ErrorKey>();
  const [pending, setPending] = useState(false);
  const signup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    if (signup && password.length < 10) return setError("passwordShort");
    setError(undefined);
    setPending(true);
    try {
      const { error } = signup
        ? await authClient.signUp.email({ name: String(form.get("name")), email, password })
        : await authClient.signIn.email({ email, password });
      if (!error) {
        router.push("/app");
        router.refresh();
        return;
      }
      setError(errorKey(error));
    } catch {
      setError("unexpected");
    }
    setPending(false);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-3xl">{signup ? t.auth.signUpTitle : t.auth.signInTitle}</h1>
      <form onSubmit={submit} className="space-y-4">
        {signup && <TextField label={t.auth.name} name="name" autoComplete="name" maxLength={100} />}
        <TextField label={t.auth.email} name="email" type="email" autoComplete="email" />
        <div>
          <TextField
            label={t.auth.password}
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            maxLength={128}
          />
          {signup && <p className="mt-1 text-sm text-muted">{t.auth.passwordHint}</p>}
        </div>
        <FormError error={error} />
        <button className="btn-main w-full" disabled={pending}>
          {pending ? t.auth.working : signup ? t.common.signUp : t.common.signIn}
        </button>
      </form>
      <p>
        {signup ? t.auth.haveAccount : t.auth.noAccount}{" "}
        <Link href={signup ? "/login" : "/signup"} className="link">
          {signup ? t.common.signIn : t.common.signUp}
        </Link>
      </p>
    </div>
  );
}
````

### src/components/client-form.tsx

Added: lines 1-24.

````tsx
"use client";

import { useT } from "@/i18n/client";
import { saveClient } from "@/server/actions";
import { ActionForm, TextField } from "./form";

export function ClientForm({
  client,
}: {
  client?: { id: string; name: string; phone: string; address: string };
}) {
  const t = useT();
  return (
    <ActionForm
      action={saveClient.bind(null, client?.id ?? null)}
      submitLabel={client ? t.common.save : t.clients.add}
      resetOnSave={!client}
    >
      <TextField label={t.clients.name} name="name" defaultValue={client?.name} maxLength={120} autoComplete="off" />
      <TextField label={t.clients.phone} name="phone" type="tel" defaultValue={client?.phone} optional autoComplete="off" />
      <TextField label={t.clients.address} name="address" defaultValue={client?.address} optional multiline />
    </ActionForm>
  );
}
````

### src/components/estimator.tsx

Added: lines 1-225.

````tsx
"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { calculateEstimate, estimateInputSchema, type EstimateInput } from "@/lib/estimate";
import { formatNumber, formatRupees, largeRange } from "@/lib/money";
import { whatsAppUrl } from "@/lib/phone";
import { QUALITIES, type RateCard } from "@/lib/rates";
import type { ErrorKey } from "@/i18n";
import { runAction } from "@/lib/run-action";
import { startQuotation } from "@/server/actions";
import { FormError } from "./form";
import { Tape } from "./tape";

function Choice<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex rounded-md border border-line bg-white">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-12 flex-1 cursor-pointer items-center justify-center px-1 text-center leading-tight first:rounded-l-md last:rounded-r-md has-checked:bg-ink has-checked:font-semibold has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-tarp"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Estimator({
  rates,
  sample,
  signedIn,
}: {
  rates: RateCard;
  sample: boolean;
  signedIn: boolean;
}) {
  const t = useT();
  const areaId = useId();
  const [areaText, setAreaText] = useState("1000");
  const [input, setInput] = useState<EstimateInput>({
    areaPerFloor: 1000,
    floors: 1,
    quality: "standard",
  });
  const [error, setError] = useState<ErrorKey>();
  const [pending, startTransition] = useTransition();

  // While the typed area is out of range, the last good result stays on screen but cannot be used.
  const valid = estimateInputSchema.safeParse({
    ...input,
    areaPerFloor: /^\d+$/.test(areaText) ? Number(areaText) : NaN,
  }).success;
  const result = calculateEstimate(input, rates);
  const range = largeRange(result.costLowPaise, result.costHighPaise);
  const unit = range.unit === "none" ? "" : t.common[range.unit];

  const setArea = (text: string) => {
    setAreaText(text);
    const area = estimateInputSchema.shape.areaPerFloor.safeParse(Number(text));
    if (area.success) setInput((current) => ({ ...current, areaPerFloor: area.data }));
  };

  const message = t.estimate.message({
    area: formatNumber(result.totalArea),
    floors: t.estimate.floorNames[input.floors - 1],
    quality: t.estimate.qualities[input.quality],
    low: range.low,
    high: range.high,
    unit,
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
      <div className="space-y-5">
        <div>
          <div className="mb-3 flex items-end justify-between gap-4">
            <label htmlFor={areaId} className="font-medium">
              {t.estimate.area}
            </label>
            <span className="flex shrink-0 items-baseline gap-2 whitespace-nowrap">
              <input
                id={areaId}
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={areaText}
                onChange={(event) => setArea(event.target.value.replace(/\D/g, ""))}
                aria-invalid={!valid}
                aria-describedby={valid ? undefined : `${areaId}-error`}
                className="w-28 rounded-md border border-line bg-white px-2 py-1 text-right text-3xl font-bold"
              />
              {t.units.sqft}
            </span>
          </div>
          <Tape value={input.areaPerFloor} onChange={(area) => setArea(String(area))} />
          {!valid && (
            <p id={`${areaId}-error`} role="alert" className="mt-2 font-medium text-stop">
              {t.estimate.areaRange}
            </p>
          )}
        </div>
        <Choice
          legend={t.estimate.floors}
          options={t.estimate.floorNames.map((label, i) => ({ value: i + 1, label }))}
          value={input.floors}
          onChange={(floors) => setInput({ ...input, floors })}
        />
        <Choice
          legend={t.estimate.quality}
          options={QUALITIES.map((value) => ({ value, label: t.estimate.qualities[value] }))}
          value={input.quality}
          onChange={(quality) => setInput({ ...input, quality })}
        />
      </div>

      <div className="space-y-5">
        <div aria-live="polite">
          <h2 className="text-lg">{t.estimate.roughCost}</h2>
          <p className="text-4xl leading-tight font-bold sm:text-5xl" data-testid="cost">
            ₹{range.low} – {range.high} {unit}
          </p>
          <p className="text-muted">
            {t.estimate.perSqft(
              formatRupees(rates.costPerSqft[input.quality]),
              formatNumber(result.totalArea),
            )}
          </p>
        </div>

        {sample && (
          <p className="border-l-4 border-stop pl-3">
            {t.estimate.sampleRates}{" "}
            {signedIn && (
              <Link href="/app/settings" className="link">
                {t.estimate.setRates}
              </Link>
            )}
          </p>
        )}

        {signedIn ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              className="btn-main"
              disabled={!valid || pending}
              onClick={() =>
                startTransition(async () => setError((await runAction(() => startQuotation(input))).error))
              }
            >
              {t.estimate.makeQuotation}
            </button>
            <a
              className="btn-plain aria-disabled:pointer-events-none aria-disabled:opacity-60"
              aria-disabled={!valid}
              href={valid ? whatsAppUrl(message) : undefined}
              target="_blank"
              rel="noreferrer"
            >
              {t.estimate.sendWhatsApp}
            </a>
            <FormError error={error} />
          </div>
        ) : (
          <div className="space-y-3">
            <Link href="/signup" className="btn-main w-full">
              {t.landing.cta}
            </Link>
            <p>
              {t.landing.haveAccount}{" "}
              <Link href="/login" className="link">
                {t.common.signIn}
              </Link>
            </p>
          </div>
        )}

        <section>
          <h2 className="text-lg">{t.estimate.materialsTitle}</h2>
          <p className="text-muted">{t.estimate.materialsNote}</p>
          <table className="mt-2 w-full">
            <tbody>
              {result.materials.map((line) => (
                <tr key={line.material} className="border-b border-line">
                  <th scope="row" className="py-2 text-left font-medium">
                    {t.estimate.materials[line.material]}
                  </th>
                  <td className="py-2 text-right">
                    {formatNumber(line.quantity)} {t.units[line.unit]}
                  </td>
                  <td className="py-2 pl-3 text-right">{formatRupees(line.amountPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted">{t.estimate.disclaimer}</p>
        </section>
      </div>
    </div>
  );
}
````

### src/components/form.tsx

Added: lines 1-101.

````tsx
"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { ErrorKey } from "@/i18n";
import { useT } from "@/i18n/client";
import { LOGO_MAX_BYTES } from "@/lib/config";
import { runAction } from "@/lib/run-action";
import type { ActionState } from "@/server/actions";

export function FormError({ error }: { error?: ErrorKey }) {
  const t = useT();
  return error ? (
    <p role="alert" className="font-medium text-stop">
      {t.errors[error]}
    </p>
  ) : null;
}

/**
 * Runs a server action without clearing what the user typed when it fails.
 * (React resets forms that use the action attribute, even after an error.)
 */
export function ActionForm({
  action,
  submitLabel,
  resetOnSave = false,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  resetOnSave?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const [state, submit, pending] = useActionState(
    (previous: ActionState, form: FormData) => runAction(() => action(previous, form)),
    {},
  );
  const [fileTooBig, setFileTooBig] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.saved && resetOnSave) formRef.current?.reset();
  }, [state, resetOnSave]);
  return (
    <form
      ref={formRef}
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        // Checked here too, because Next.js rejects large uploads before our server code runs.
        const tooBig = [...form.values()].some((v) => v instanceof File && v.size > LOGO_MAX_BYTES);
        setFileTooBig(tooBig);
        if (!tooBig) startTransition(() => submit(form));
      }}
    >
      {children}
      <FormError error={fileTooBig ? "logo" : state.error} />
      <div className="flex items-center gap-4">
        <button className="btn-main" disabled={pending}>
          {pending ? t.common.saving : submitLabel}
        </button>
        {state.saved && !pending && !fileTooBig && <p role="status">{t.common.saved}</p>}
      </div>
    </form>
  );
}

export function TextField({
  label,
  name,
  defaultValue = "",
  optional = false,
  multiline = false,
  ...rest
}: {
  label: string;
  name: string;
  defaultValue?: string;
  optional?: boolean;
  multiline?: boolean;
  type?: string;
  inputMode?: "tel" | "decimal";
  autoComplete?: string;
  maxLength?: number;
}) {
  const t = useT();
  return (
    <label className="block">
      <span className="label">
        {label}
        {optional && <span className="font-normal text-muted"> ({t.common.optional})</span>}
      </span>
      {multiline ? (
        <textarea name={name} defaultValue={defaultValue} rows={3} className="field" maxLength={500} />
      ) : (
        <input name={name} defaultValue={defaultValue} required={!optional} className="field" {...rest} />
      )}
    </label>
  );
}
````

### src/components/header.tsx

Added: lines 1-16.

````tsx
import Link from "next/link";
import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/config";
import { LanguageToggle } from "./language-toggle";

export function Header({ home, children }: { home: string; children?: ReactNode }) {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-2">
      <Link href={home} className="flex min-h-11 items-center text-xl font-bold">
        {APP_NAME}
      </Link>
      {children}
      <LanguageToggle />
    </header>
  );
}
````

### src/components/language-toggle.tsx

Added: lines 1-13.

````tsx
import { getLocale } from "@/i18n/server";
import { setLanguage } from "@/server/actions";

export async function LanguageToggle() {
  const next = (await getLocale()) === "ta" ? "en" : "ta";
  return (
    <form action={setLanguage}>
      <button name="locale" value={next} lang={next} className="link min-h-11 px-1">
        {next === "ta" ? "தமிழ்" : "English"}
      </button>
    </form>
  );
}
````

### src/components/nav.tsx

Added: lines 1-34.

````tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";

/** At the bottom on phones, within thumb reach. In the header on wider screens. */
export function Nav() {
  const t = useT();
  const path = usePathname();
  const items = [
    { href: "/app", label: t.nav.estimate },
    { href: "/app/quotations", label: t.nav.quotations },
    { href: "/app/clients", label: t.nav.clients },
    { href: "/app/settings", label: t.nav.settings },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0">
      {items.map(({ href, label }) => {
        const current = href === "/app" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="flex min-h-14 flex-1 items-center justify-center border-t-4 border-transparent px-2 text-center leading-tight aria-[current=page]:border-tarp aria-[current=page]:font-bold aria-[current=page]:text-tarp sm:min-h-12 sm:border-t-0 sm:border-b-4 sm:px-4"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
````

### src/components/quotation-form.tsx

Added: lines 1-319.

````tsx
"use client";

import { useRef, useState, useTransition } from "react";
import { getDictionary, type ErrorKey } from "@/i18n";
import { useT } from "@/i18n/client";
import { formatRupees, lineAmount, parseQuantityMilli, parseRupees, percentOf } from "@/lib/money";
import { UNITS, type Unit } from "@/lib/rates";
import { LOCALES, type Locale } from "@/lib/validation";
import { runAction } from "@/lib/run-action";
import { saveQuotation } from "@/server/actions";
import { FormError } from "./form";

type ItemDraft = { key: number; description: string; unit: Unit; quantity: string; rate: string };

/** Text that depends on the quotation language, so it can follow the language choice. */
export type DocumentText = { subject: string; notes: string; firstItem: string };

export type QuotationDraft = {
  id: string | null;
  estimateId: string | null;
  clientId: string | null;
  language: Locale;
  subject: string;
  notes: string;
  gstPercent: number;
  items: Omit<ItemDraft, "key">[];
};

export function QuotationForm({
  draft,
  clients,
  suggested,
}: {
  draft: QuotationDraft;
  clients: { id: string; name: string }[];
  /** Given for new quotations only: starting text in each language. */
  suggested?: Record<Locale, DocumentText>;
}) {
  const t = useT();
  const nextKey = useRef(draft.items.length);
  const [language, setLanguage] = useState(draft.language);
  const [subject, setSubject] = useState(draft.subject);
  const [notes, setNotes] = useState(draft.notes);
  const [gst, setGst] = useState(String(draft.gstPercent));
  const [items, setItems] = useState<ItemDraft[]>(draft.items.map((item, key) => ({ ...item, key })));
  const [clientId, setClientId] = useState(draft.clientId ?? "");
  const [addingClient, setAddingClient] = useState(clients.length === 0);
  const [newClient, setNewClient] = useState({ name: "", phone: "", address: "" });
  const [error, setError] = useState<ErrorKey>();
  const [pending, startTransition] = useTransition();

  const amounts = items.map((item) => {
    const quantity = parseQuantityMilli(item.quantity);
    const rate = parseRupees(item.rate);
    return quantity === null || rate === null ? null : lineAmount(quantity, rate);
  });
  const subtotal = amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0);
  const gstPercent = /^\d{1,2}$/.test(gst) ? Number(gst) : 0;
  const gstAmount = percentOf(subtotal, gstPercent);

  function changeLanguage(next: Locale) {
    // Swap suggested text only where the user has not edited it.
    if (suggested) {
      const from = suggested[language];
      const to = suggested[next];
      if (subject === from.subject) setSubject(to.subject);
      if (notes === from.notes) setNotes(to.notes);
      setItems((current) =>
        current.map((item) =>
          item.description === from.firstItem ? { ...item, description: to.firstItem } : item,
        ),
      );
    }
    setLanguage(next);
  }

  const updateItem = (key: number, change: Partial<ItemDraft>) =>
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));

  function submit() {
    setError(undefined);
    startTransition(async () => {
      const state = await runAction(() =>
        saveQuotation(draft.id, {
          clientId: addingClient ? null : clientId || null,
          newClient: addingClient ? newClient : null,
          estimateId: draft.estimateId,
          language,
          subject,
          notes,
          gstPercent: /^\d+$/.test(gst || "0") ? Number(gst || "0") : -1,
          items: items.map((item) => ({
            description: item.description,
            unit: item.unit,
            quantityMilli: parseQuantityMilli(item.quantity) ?? 0,
            ratePaise: parseRupees(item.rate) ?? -1,
          })),
        }),
      );
      setError(state.error);
    });
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <section className="panel space-y-4">
        <h2 className="text-lg">{t.quotations.client}</h2>
        {addingClient ? (
          <>
            {(["name", "phone", "address"] as const).map((name) => (
              <label key={name} className="block">
                <span className="label">
                  {t.clients[name]}
                  {name !== "name" && (
                    <span className="font-normal text-muted"> ({t.common.optional})</span>
                  )}
                </span>
                <input
                  className="field"
                  value={newClient[name]}
                  required={name === "name"}
                  inputMode={name === "phone" ? "tel" : undefined}
                  autoComplete="off"
                  onChange={(event) => setNewClient({ ...newClient, [name]: event.target.value })}
                />
              </label>
            ))}
            {clients.length > 0 && (
              <button type="button" className="link min-h-11" onClick={() => setAddingClient(false)}>
                {t.quotations.existingClient}
              </button>
            )}
          </>
        ) : (
          <>
            <select
              className="field"
              aria-label={t.quotations.client}
              value={clientId}
              required
              onChange={(event) => setClientId(event.target.value)}
            >
              <option value="">{t.quotations.chooseClient}</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
            <button type="button" className="link min-h-11" onClick={() => setAddingClient(true)}>
              {t.quotations.newClient}
            </button>
          </>
        )}
      </section>

      <section className="panel space-y-4">
        <label className="block">
          <span className="label">{t.quotations.language}</span>
          <select
            className="field"
            value={language}
            onChange={(event) => changeLanguage(event.target.value as Locale)}
          >
            {LOCALES.map((locale) => (
              <option key={locale} value={locale}>
                {locale === "ta" ? "தமிழ்" : "English"}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">{t.quotations.subject}</span>
          <input
            className="field"
            value={subject}
            maxLength={200}
            required
            onChange={(event) => setSubject(event.target.value)}
          />
        </label>
      </section>

      <section className="panel">
        <h2 className="mb-4 text-lg">{t.quotations.items}</h2>
        <ul className="space-y-5">
          {items.map((item, index) => (
            <li key={item.key} className="space-y-3 border-b border-line pb-5">
              <label className="block">
                <span className="label">{t.quotations.description}</span>
                <textarea
                  className="field"
                  rows={2}
                  maxLength={500}
                  required
                  value={item.description}
                  onChange={(event) => updateItem(item.key, { description: event.target.value })}
                />
              </label>
              <div className="grid grid-cols-[1fr_1.35fr_1.15fr] gap-2">
                <label>
                  <span className="label">{t.quotations.quantity}</span>
                  <input
                    className="field text-right"
                    inputMode="decimal"
                    required
                    value={item.quantity}
                    onChange={(event) => updateItem(item.key, { quantity: event.target.value })}
                  />
                </label>
                <label>
                  <span className="label">{t.quotations.unit}</span>
                  <select
                    className="field px-1"
                    value={item.unit}
                    onChange={(event) => updateItem(item.key, { unit: event.target.value as Unit })}
                  >
                    {/* Shown in the quotation's language, as it will be printed. */}
                    {UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {getDictionary(language).units[unit]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="label">{t.quotations.rate}</span>
                  <input
                    className="field text-right"
                    inputMode="decimal"
                    required
                    value={item.rate}
                    onChange={(event) => updateItem(item.key, { rate: event.target.value })}
                  />
                </label>
              </div>
              <div className="flex min-h-11 items-center justify-between">
                {items.length > 1 ? (
                  <button
                    type="button"
                    className="min-h-11 font-semibold text-stop underline underline-offset-4"
                    onClick={() => setItems(items.filter((other) => other.key !== item.key))}
                  >
                    {t.quotations.removeItem}
                  </button>
                ) : (
                  <span />
                )}
                <strong>{amounts[index] === null ? "–" : formatRupees(amounts[index])}</strong>
              </div>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn-plain mt-4"
          onClick={() =>
            setItems([
              ...items,
              { key: nextKey.current++, description: "", unit: "sqft", quantity: "", rate: "" },
            ])
          }
        >
          {t.quotations.addItem}
        </button>

        <dl className="mt-6 ml-auto max-w-sm space-y-2">
          <div className="flex justify-between">
            <dt>{t.quotations.subtotal}</dt>
            <dd>{formatRupees(subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt>
              <label className="flex items-center gap-3">
                {t.quotations.gst}
                <input
                  className="field w-20 text-right"
                  inputMode="numeric"
                  maxLength={2}
                  value={gst}
                  onChange={(event) => setGst(event.target.value)}
                />
              </label>
            </dt>
            <dd>{formatRupees(gstAmount)}</dd>
          </div>
          <div className="flex justify-between border-t-2 border-ink pt-2 text-xl font-bold">
            <dt>{t.quotations.total}</dt>
            <dd data-testid="total">{formatRupees(subtotal + gstAmount)}</dd>
          </div>
        </dl>
      </section>

      <section className="panel">
        <label className="block">
          <span className="label">{t.quotations.notes}</span>
          <textarea
            className="field"
            rows={5}
            maxLength={3000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
      </section>

      <FormError error={error} />
      <button className="btn-main w-full sm:w-auto" disabled={pending}>
        {pending ? t.common.saving : t.quotations.saveQuotation}
      </button>
    </form>
  );
}
````

### src/components/rates-form.tsx

Added: lines 1-111.

````tsx
"use client";

import { useState, useTransition } from "react";
import type { ErrorKey } from "@/i18n";
import { useT } from "@/i18n/client";
import { paiseToInput, parseQuantityMilli, parseRupees } from "@/lib/money";
import { MATERIALS, MATERIAL_UNIT, QUALITIES, type RateCard } from "@/lib/rates";
import { runAction } from "@/lib/run-action";
import { saveRates } from "@/server/actions";
import { FormError } from "./form";

export function RatesForm({ rates }: { rates: RateCard }) {
  const t = useT();
  const [error, setError] = useState<ErrorKey>();
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(form: FormData) {
    const money = (name: string) => parseRupees(String(form.get(name))) ?? NaN;
    const factor = (name: string) => (parseQuantityMilli(String(form.get(name))) ?? NaN) / 1000;
    const values = {
      costPerSqft: Object.fromEntries(QUALITIES.map((q) => [q, money(q)])),
      rangePercent: factor("range"),
      materials: Object.fromEntries(
        MATERIALS.map((m) => [m, { perSqft: factor(`${m}-factor`), ratePaise: money(`${m}-rate`) }]),
      ),
    } as RateCard;
    startTransition(async () => {
      const state = await runAction(() => saveRates(values));
      setError(state.error);
      setSaved(Boolean(state.saved));
    });
  }

  const number = (name: string, value: string, label: string) => (
    <input
      name={name}
      defaultValue={value}
      aria-label={label}
      inputMode="decimal"
      required
      className="field text-right"
    />
  );

  return (
    <form
      className="space-y-5"
      onChange={() => setSaved(false)}
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
    >
      <fieldset>
        <legend className="mb-2 text-lg font-bold">{t.rates.costTitle} (₹)</legend>
        <div className="grid grid-cols-3 gap-3">
          {QUALITIES.map((q) => (
            <div key={q}>
              <span className="label" aria-hidden="true">
                {t.estimate.qualities[q]}
              </span>
              {number(q, paiseToInput(rates.costPerSqft[q]), t.estimate.qualities[q])}
            </div>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center justify-between gap-4">
        <span className="font-medium">{t.rates.range}</span>
        <span className="w-24 shrink-0">{number("range", String(rates.rangePercent), t.rates.range)}</span>
      </label>
      <table className="w-full">
        <caption className="mb-2 text-left text-lg font-bold">{t.rates.materialsTitle}</caption>
        <thead>
          <tr className="text-left align-bottom text-sm text-muted">
            <td />
            <th className="px-1 pb-1 font-medium">{t.rates.perSqft}</th>
            <th className="px-1 pb-1 font-medium">{t.rates.rate}</th>
          </tr>
        </thead>
        <tbody>
          {MATERIALS.map((m) => {
            const name = `${t.estimate.materials[m]} (${t.units[MATERIAL_UNIT[m]]})`;
            return (
              <tr key={m}>
                <th scope="row" className="py-1 pr-2 text-left leading-tight font-medium">
                  {t.estimate.materials[m]}
                  <span className="block text-sm font-normal text-muted">{t.units[MATERIAL_UNIT[m]]}</span>
                </th>
                <td className="w-28 p-1">
                  {number(`${m}-factor`, String(rates.materials[m].perSqft), `${name}: ${t.rates.perSqft}`)}
                </td>
                <td className="w-28 p-1">
                  {number(`${m}-rate`, paiseToInput(rates.materials[m].ratePaise), `${name}: ${t.rates.rate}`)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-muted">{t.rates.savedQuotesNote}</p>
      <FormError error={error} />
      <div className="flex items-center gap-4">
        <button className="btn-main" disabled={pending}>
          {pending ? t.common.saving : t.common.save}
        </button>
        {saved && !pending && <p role="status">{t.common.saved}</p>}
      </div>
    </form>
  );
}
````

### src/components/share-pdf.tsx

Added: lines 1-58.

````tsx
"use client";

import { useState } from "react";
import { useT } from "@/i18n/client";

type State = "idle" | "loading" | "ready" | "unsupported" | "failed";

/**
 * Opens the phone's share sheet with the PDF itself. Needs HTTPS (or localhost).
 * Browsers allow sharing only shortly after a tap. If making the PDF took longer than that,
 * the file is kept and the next tap shares it at once.
 */
export function SharePdfButton({ url, fileName }: { url: string; fileName: string }) {
  const t = useT();
  const [state, setState] = useState<State>("idle");
  const [file, setFile] = useState<File>();

  async function share() {
    try {
      let pdf = file;
      if (!pdf) {
        setState("loading");
        const response = await fetch(url);
        if (!response.ok) throw new Error(`PDF request failed: ${response.status}`);
        pdf = new File([await response.blob()], fileName, { type: "application/pdf" });
      }
      if (!navigator.canShare?.({ files: [pdf] })) return setState("unsupported");
      setFile(pdf);
      await navigator.share({ files: [pdf] });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError") return setState("ready");
      if (name !== "AbortError") return setState("failed"); // AbortError: the user closed the sheet
    }
    // Fetch again next time, in case the quotation has been edited.
    setFile(undefined);
    setState("idle");
  }

  const label =
    state === "loading"
      ? t.auth.working
      : state === "ready"
        ? t.quotations.shareAgain
        : t.quotations.sharePdf;
  return (
    <div>
      <button type="button" className="btn-plain w-full" onClick={share} disabled={state === "loading"}>
        {label}
      </button>
      {(state === "unsupported" || state === "failed") && (
        <p role="alert" className="mt-2">
          {state === "failed" ? t.quotations.shareFailed : t.quotations.shareUnsupported}
        </p>
      )}
    </div>
  );
}
````

### src/components/sign-out.tsx

Added: lines 1-22.

````tsx
"use client";

import { useT } from "@/i18n/client";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const t = useT();
  return (
    <button
      type="button"
      className="link min-h-11"
      onClick={async () => {
        await authClient.signOut();
        // A full page load, so no private page stays in the browser's memory.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login");
      }}
    >
      {t.common.signOut}
    </button>
  );
}
````

### src/components/tape.tsx

Added: lines 1-75.

````tsx
"use client";

import { useEffect, useRef } from "react";
import { AREA_MAX, AREA_MIN } from "@/lib/estimate";
import { formatNumber } from "@/lib/money";

const STEP = 50;
const STEP_PX = 10;
/** 500, 1000, 1500 and so on. The long marks in globals.css line up with these. */
const LABELS = Array.from({ length: AREA_MAX / 500 }, (_, i) => (i + 1) * 500);

/**
 * A tape the user drags under a fixed marker. Touch and mouse only: the number box beside it
 * is the accessible control, so this is hidden from screen readers and the tab order.
 */
export function Tape({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  /** Last position set by code, so its scroll event is not mistaken for a drag. */
  const placed = useRef(-1);
  const drag = useRef<{ x: number; left: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const target = Math.round(((value - AREA_MIN) / STEP) * STEP_PX);
    if (Math.abs(el.scrollLeft - target) < STEP_PX) return;
    placed.current = target;
    el.scrollLeft = target;
  }, [value]);

  return (
    <div className="relative" aria-hidden="true">
      <div
        ref={box}
        tabIndex={-1}
        data-testid="tape"
        className="tape h-20 rounded-md select-none"
        onScroll={(event) => {
          const left = event.currentTarget.scrollLeft;
          if (Math.abs(left - placed.current) <= 1) return;
          placed.current = -1;
          const next = AREA_MIN + Math.round(left / STEP_PX) * STEP;
          if (next !== value) onChange(Math.min(next, AREA_MAX));
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse") return; // touch scrolls by itself
          drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current) {
            event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
          }
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="flex h-full w-max px-[50%]">
          <div className="tape-marks" style={{ width: ((AREA_MAX - AREA_MIN) / STEP) * STEP_PX + 2 }}>
            {LABELS.map((label) => (
              <span
                key={label}
                className="absolute top-8 -translate-x-1/2 text-lg font-bold"
                style={{ left: ((label - AREA_MIN) / STEP) * STEP_PX }}
              >
                {formatNumber(label)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute -top-1 -bottom-1 left-1/2 w-1 -translate-x-1/2 rounded-full bg-stop" />
    </div>
  );
}
````

### src/db/index.ts

Added: lines 1-11.

````ts
import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/server/env";
import * as schema from "./schema";

// Reuse one pool across hot reloads in development.
const store = globalThis as unknown as { pool?: Pool };
const pool = (store.pool ??= new Pool({ connectionString: env.DATABASE_URL }));

export const db = drizzle(pool, { schema });
````

### src/db/schema.ts

Added: lines 1-242.

````ts
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { EstimateInput, EstimateResult } from "@/lib/estimate";
import type { RateCard, Unit } from "@/lib/rates";
import type { Locale, QuotationStatus } from "@/lib/validation";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const paise = (name: string) => bigint(name, { mode: "number" });

// ---------- Login (shape set by Better Auth) ----------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.identifier)],
);

// ---------- Business data ----------
// Every table has org_id. Links between tables include org_id, so the database itself
// refuses a row that points at another organisation's record.

export const organisation = pgTable("organisation", {
  id: id(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  address: text("address").notNull().default(""),
  gstin: text("gstin").notNull().default(""),
  /** data: URL of a checked PNG or JPEG */
  logo: text("logo"),
  language: text("language").$type<Locale>().notNull().default("ta"),
  lastQuotationNumber: integer("last_quotation_number").notNull().default(0),
  createdAt: createdAt(),
});

const orgId = () =>
  uuid("org_id")
    .notNull()
    .references(() => organisation.id, { onDelete: "cascade" });

export const member = pgTable(
  "member",
  {
    id: id(),
    orgId: orgId(),
    /** Unique: one organisation per login for now. */
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<"owner" | "staff">().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.orgId)],
);

export const rateCard = pgTable("rate_card", {
  orgId: orgId().primaryKey(),
  values: jsonb("values").$type<RateCard>().notNull(),
  /** False until the contractor saves their own rates. */
  customised: boolean("customised").notNull().default(false),
  updatedAt: updatedAt(),
});

export const client = pgTable(
  "client",
  {
    id: id(),
    orgId: orgId(),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    address: text("address").notNull().default(""),
    createdAt: createdAt(),
  },
  (t) => [unique().on(t.orgId, t.id)],
);

export const project = pgTable(
  "project",
  {
    id: id(),
    orgId: orgId(),
    clientId: uuid("client_id").notNull(),
    name: text("name").notNull(),
    siteAddress: text("site_address").notNull().default(""),
    areaPerFloor: integer("area_per_floor"),
    floors: integer("floors"),
    status: text("status").$type<"active" | "completed" | "stopped">().notNull().default("active"),
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.orgId, t.id),
    foreignKey({ columns: [t.orgId, t.clientId], foreignColumns: [client.orgId, client.id] }),
  ],
);

export const estimate = pgTable(
  "estimate",
  {
    id: id(),
    orgId: orgId(),
    projectId: uuid("project_id"),
    input: jsonb("input").$type<EstimateInput>().notNull(),
    result: jsonb("result").$type<EstimateResult>().notNull(),
    /** Rates used at the time. Later rate edits do not touch this. */
    rates: jsonb("rates").$type<RateCard>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique().on(t.orgId, t.id),
    foreignKey({ columns: [t.orgId, t.projectId], foreignColumns: [project.orgId, project.id] }),
  ],
);

export const quotation = pgTable(
  "quotation",
  {
    id: id(),
    orgId: orgId(),
    number: integer("number").notNull(),
    clientId: uuid("client_id").notNull(),
    estimateId: uuid("estimate_id"),
    language: text("language").$type<Locale>().notNull(),
    status: text("status").$type<QuotationStatus>().notNull().default("draft"),
    subject: text("subject").notNull(),
    notes: text("notes").notNull().default(""),
    gstPercent: integer("gst_percent").notNull().default(0),
    subtotalPaise: paise("subtotal_paise").notNull(),
    gstPaise: paise("gst_paise").notNull(),
    totalPaise: paise("total_paise").notNull(),
    /** Rate card copied from the estimate, when there was one. Item rates live on the items. */
    rates: jsonb("rates").$type<RateCard>(),
    shareToken: text("share_token").unique(),
    shareExpiresAt: timestamp("share_expires_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique().on(t.orgId, t.id),
    unique().on(t.orgId, t.number),
    foreignKey({ columns: [t.orgId, t.clientId], foreignColumns: [client.orgId, client.id] }),
    foreignKey({ columns: [t.orgId, t.estimateId], foreignColumns: [estimate.orgId, estimate.id] }),
    check("quotation_total", sql`${t.totalPaise} = ${t.subtotalPaise} + ${t.gstPaise}`),
  ],
);

export const quotationItem = pgTable(
  "quotation_item",
  {
    id: id(),
    orgId: orgId(),
    quotationId: uuid("quotation_id").notNull(),
    position: integer("position").notNull(),
    description: text("description").notNull(),
    unit: text("unit").$type<Unit>().notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
    ratePaise: paise("rate_paise").notNull(),
    amountPaise: paise("amount_paise").notNull(),
  },
  (t) => [
    unique().on(t.quotationId, t.position),
    foreignKey({
      columns: [t.orgId, t.quotationId],
      foreignColumns: [quotation.orgId, quotation.id],
    }).onDelete("cascade"),
  ],
);
````

### src/db/types.ts

Added: lines 1-5.

````ts
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Either the real database or the in-memory one used by tests. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
````

### src/i18n/client.tsx

Added: lines 1-14.

````tsx
"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "@/lib/validation";
import { DEFAULT_LOCALE, getDictionary } from ".";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export const useLocale = () => useContext(LocaleContext);
export const useT = () => getDictionary(useLocale());
````

### src/i18n/en.ts

Added: lines 1-193.

````ts
import type { Material, Quality, Unit } from "@/lib/rates";
import type { QuotationStatus } from "@/lib/validation";

const en = {
  common: {
    save: "Save",
    saved: "Saved",
    saving: "Saving…",
    cancel: "Cancel",
    edit: "Edit",
    optional: "optional",
    signIn: "Log in",
    signUp: "Create account",
    signOut: "Log out",
    lakh: "lakh",
    crore: "crore",
    language: "Language",
    tryAgain: "Try again",
    pageError: "This page did not load. Check your connection and try again.",
  },
  nav: { estimate: "Estimate", quotations: "Quotations", clients: "Clients", settings: "Settings" },
  landing: {
    title: "Give the estimate before you leave the client's house.",
    lead: "Slide the tape to the built-up area. Then send a quotation in Tamil or English on WhatsApp.",
    cta: "Create account to send quotations",
    haveAccount: "Already have an account?",
  },
  estimate: {
    title: "Quick estimate",
    area: "Area of one floor",
    areaRange: "Enter an area from 100 to 10,000 sq.ft.",
    floors: "Floors",
    floorNames: ["Ground", "G+1", "G+2", "G+3"],
    quality: "Quality",
    qualities: { basic: "Basic", standard: "Standard", premium: "Premium" } as Record<Quality, string>,
    roughCost: "Rough cost",
    perSqft: (rate: string, area: string) => `${rate} per sq.ft for ${area} sq.ft`,
    materialsTitle: "Main materials",
    materialsNote: "These are part of the cost above, not extra.",
    materials: {
      cement: "Cement",
      steel: "Steel",
      sand: "Sand",
      aggregate: "Blue metal",
      bricks: "Bricks",
    } as Record<Material, string>,
    sampleRates: "These are sample rates, not market rates.",
    setRates: "Enter your own rates",
    disclaimer: "For rough cost and quantity only. Not for structural design.",
    makeQuotation: "Make quotation",
    sendWhatsApp: "Send on WhatsApp",
    message: (p: { area: string; floors: string; quality: string; low: string; high: string; unit: string }) =>
      `Hello, here is the rough estimate you asked for.\n\n${p.area} sq.ft, ${p.floors}, ${p.quality} quality\nCost: ₹${p.low} to ₹${p.high} ${p.unit}\n\nThis is approximate. I will send the exact quotation after seeing the plan and the site.`,
  },
  auth: {
    signInTitle: "Log in",
    signUpTitle: "Create your account",
    name: "Your name",
    email: "Email",
    password: "Password",
    passwordHint: "At least 10 characters",
    noAccount: "New here?",
    haveAccount: "Already have an account?",
    working: "Please wait…",
  },
  setup: {
    title: "Your business details",
    lead: "These appear at the top of your quotations.",
    submit: "Save and start",
  },
  profile: {
    title: "Business details",
    name: "Business name",
    phone: "Phone number",
    address: "Address",
    gstin: "GSTIN",
    language: "Default quotation language",
    logo: "Logo",
    logoHint: "PNG or JPEG, up to 200 KB",
    removeLogo: "Remove logo",
  },
  rates: {
    title: "Your rates",
    warning: "You are using sample rates. Enter your own before you quote a client.",
    costTitle: "Cost per sq.ft",
    range: "Range shown to client (± %)",
    materialsTitle: "Materials",
    perSqft: "Needed per sq.ft",
    rate: "Rate (₹)",
    savedQuotesNote: "Changing these does not change saved quotations.",
  },
  clients: {
    title: "Clients",
    empty: "No clients yet. Add one here, or while making a quotation.",
    add: "Add client",
    name: "Client name",
    phone: "WhatsApp number",
    address: "Site address",
  },
  quotations: {
    title: "Quotations",
    empty: "No quotations yet. Start with a quick estimate.",
    startEstimate: "Start an estimate",
    new: "New quotation",
    editTitle: "Edit quotation",
    number: (n: number) => `Quotation ${n}`,
    client: "Client",
    chooseClient: "Choose a client",
    newClient: "New client",
    existingClient: "Choose saved client",
    language: "Quotation language",
    subject: "Work",
    items: "Items",
    description: "Description",
    unit: "Unit",
    quantity: "Quantity",
    rate: "Rate (₹)",
    amount: "Amount",
    addItem: "Add item",
    removeItem: "Remove item",
    gst: "GST %",
    notes: "Terms",
    subtotal: "Subtotal",
    gstAmount: (p: number) => `GST ${p}%`,
    total: "Total",
    saveQuotation: "Save quotation",
    openPdf: "Open PDF",
    sharePdf: "Share PDF file",
    shareUnsupported: "This browser cannot share files. Open the PDF and send it from there.",
    shareAgain: "PDF ready. Tap to share",
    shareFailed: "The PDF did not load. Check your connection and try again.",
    sendWhatsApp: "Send link on WhatsApp",
    linkNote: "The link opens the PDF without login and stops working after 14 days.",
    status: "Status",
    statuses: { draft: "Draft", sent: "Sent", accepted: "Accepted", rejected: "Rejected" } as Record<
      QuotationStatus,
      string
    >,
    acceptedLocked: "Accepted quotations cannot be edited. Change the status first.",
  },
  units: {
    sqft: "sq.ft",
    cft: "cft",
    rft: "rft",
    bag: "bags",
    kg: "kg",
    nos: "nos",
    day: "days",
    ls: "lump sum",
  } as Record<Unit, string>,
  doc: {
    title: "Quotation",
    number: "No.",
    date: "Date",
    to: "To",
    subject: "Work",
    item: "Description",
    unit: "Unit",
    quantity: "Qty",
    rate: "Rate",
    amount: "Amount",
    subtotal: "Subtotal",
    gst: "GST",
    total: "Total",
    terms: "Terms",
    signature: "Signature",
    defaultTerms:
      "This quotation is valid for 15 days.\nThe amount may change if the plan or materials change.",
    defaultSubject: (area: string, floors: string) => `House construction, ${area} sq.ft, ${floors}`,
    defaultItem: (quality: string) => `Construction with materials and labour, ${quality} quality`,
    message: (p: { client: string; business: string; number: number; total: string; link: string }) =>
      `Hello ${p.client},\n\nHere is quotation ${p.number} from ${p.business}.\nTotal: ${p.total}\n\n${p.link}\n\nPlease message me if you have any questions.`,
  },
  errors: {
    invalid: "Check the highlighted details and try again.",
    unexpected: "That did not save. Check your connection and try again.",
    credentials: "Email or password is wrong.",
    emailTaken: "This email already has an account. Log in instead.",
    passwordShort: "Use a password of at least 10 characters.",
    tooMany: "Too many attempts. Wait a minute and try again.",
    phone: "Enter a valid phone number, for example 98765 43210.",
    gstin: "Enter the 15-character GSTIN, or leave it empty.",
    logo: "Use a PNG or JPEG up to 200 KB.",
    client: "Choose a client or enter a new client's name.",
    items: "Each item needs a description, a quantity and a rate.",
    notFound: "This page or record does not exist.",
    linkExpired: "This link has expired. Ask your contractor to send it again.",
  },
};

export default en;
export type Dictionary = typeof en;
export type ErrorKey = keyof Dictionary["errors"];
````

### src/i18n/index.ts

Added: lines 1-10.

````ts
import type { Locale } from "@/lib/validation";
import en, { type Dictionary } from "./en";
import ta from "./ta";

export type { Dictionary, ErrorKey } from "./en";
export const DEFAULT_LOCALE: Locale = "ta";
export const LOCALE_COOKIE = "lang";

const dictionaries: Record<Locale, Dictionary> = { en, ta };
export const getDictionary = (locale: Locale) => dictionaries[locale];
````

### src/i18n/server.ts

Added: lines 1-11.

````ts
import "server-only";
import { cookies } from "next/headers";
import { LOCALES, type Locale } from "@/lib/validation";
import { DEFAULT_LOCALE, LOCALE_COOKIE, getDictionary } from ".";

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return LOCALES.find((locale) => locale === value) ?? DEFAULT_LOCALE;
}

export const getT = async () => getDictionary(await getLocale());
````

### src/i18n/ta.ts

Added: lines 1-188.

````ts
import type { Dictionary } from "./en";

/** Everyday Tamil, keeping the English words used on site (estimate, quotation, steel). */
const ta: Dictionary = {
  common: {
    save: "சேமி",
    saved: "சேமிக்கப்பட்டது",
    saving: "சேமிக்கிறது…",
    cancel: "வேண்டாம்",
    edit: "திருத்து",
    optional: "விருப்பம்",
    signIn: "Login",
    signUp: "புது account",
    signOut: "Logout",
    lakh: "லட்சம்",
    crore: "கோடி",
    language: "மொழி",
    tryAgain: "மறுபடியும் முயற்சி செய்",
    pageError: "இந்த பக்கம் வரவில்லை. Internet-ஐ சரிபார்த்து மறுபடியும் முயற்சி செய்யுங்க.",
  },
  nav: { estimate: "Estimate", quotations: "Quotation", clients: "Clients", settings: "Settings" },
  landing: {
    title: "Client வீட்டிலிருந்து கிளம்பும் முன்பே estimate கொடுங்க.",
    lead: "Tape-ஐ நகர்த்தி சதுர அடியை வையுங்க. பிறகு தமிழிலோ ஆங்கிலத்திலோ quotation-ஐ WhatsApp-ல் அனுப்புங்க.",
    cta: "Quotation அனுப்ப account தொடங்குங்க",
    haveAccount: "ஏற்கனவே account இருக்கா?",
  },
  estimate: {
    title: "உடனடி estimate",
    area: "ஒரு மாடியின் பரப்பளவு",
    areaRange: "100 முதல் 10,000 சதுர அடி வரை கொடுங்க.",
    floors: "மாடிகள்",
    floorNames: ["தரைத்தளம்", "G+1", "G+2", "G+3"],
    quality: "தரம்",
    qualities: { basic: "சாதாரணம்", standard: "நடுத்தரம்", premium: "உயர்தரம்" },
    roughCost: "தோராய செலவு",
    perSqft: (rate, area) => `${area} சதுர அடி, ஒரு சதுர அடிக்கு ${rate}`,
    materialsTitle: "முக்கிய பொருட்கள்",
    materialsNote: "இது மேலே உள்ள செலவுக்குள் அடங்கும், கூடுதல் இல்லை.",
    materials: {
      cement: "சிமெண்ட்",
      steel: "கம்பி",
      sand: "மணல்",
      aggregate: "ஜல்லி",
      bricks: "செங்கல்",
    },
    sampleRates: "இவை மாதிரி rate மட்டுமே, சந்தை விலை இல்லை.",
    setRates: "உங்க rate-ஐ கொடுங்க",
    disclaimer: "தோராய செலவு மற்றும் அளவுக்கு மட்டும். Structural design-க்கு பயன்படுத்தக் கூடாது.",
    makeQuotation: "Quotation தயார் செய்",
    sendWhatsApp: "WhatsApp-ல் அனுப்பு",
    message: (p) =>
      `வணக்கம், நீங்க கேட்ட தோராய estimate இதோ.\n\n${p.area} சதுர அடி, ${p.floors}, ${p.quality}\nசெலவு: ₹${p.low} முதல் ₹${p.high} ${p.unit} வரை\n\nஇது தோராயமான தொகை. Plan மற்றும் இடத்தைப் பார்த்த பிறகு சரியான quotation அனுப்புறேன்.`,
  },
  auth: {
    signInTitle: "Login",
    signUpTitle: "புது account தொடங்குங்க",
    name: "உங்க பெயர்",
    email: "Email",
    password: "Password",
    passwordHint: "குறைந்தது 10 எழுத்துகள்",
    noAccount: "புதுசா வந்திருக்கீங்களா?",
    haveAccount: "ஏற்கனவே account இருக்கா?",
    working: "காத்திருங்க…",
  },
  setup: {
    title: "உங்க தொழில் விவரம்",
    lead: "இவை உங்க quotation-ன் மேல் பகுதியில் வரும்.",
    submit: "சேமித்து தொடங்கு",
  },
  profile: {
    title: "தொழில் விவரம்",
    name: "நிறுவனத்தின் பெயர்",
    phone: "Phone number",
    address: "முகவரி",
    gstin: "GSTIN",
    language: "Quotation-ன் வழக்கமான மொழி",
    logo: "Logo",
    logoHint: "PNG அல்லது JPEG, 200 KB வரை",
    removeLogo: "Logo-வை நீக்கு",
  },
  rates: {
    title: "உங்க rate",
    warning: "இப்போது மாதிரி rate உள்ளது. Client-க்கு கொடுக்கும் முன் உங்க rate-ஐ மாத்துங்க.",
    costTitle: "ஒரு சதுர அடிக்கு செலவு",
    range: "Client-க்கு காட்டும் வித்தியாசம் (± %)",
    materialsTitle: "பொருட்கள்",
    perSqft: "ஒரு சதுர அடிக்கு அளவு",
    rate: "விலை (₹)",
    savedQuotesNote: "இதை மாத்தினாலும் சேமித்த quotation மாறாது.",
  },
  clients: {
    title: "Clients",
    empty: "இன்னும் client யாரும் இல்லை. இங்கே சேருங்க, அல்லது quotation செய்யும்போது சேருங்க.",
    add: "Client சேர்",
    name: "Client பெயர்",
    phone: "WhatsApp number",
    address: "Site முகவரி",
  },
  quotations: {
    title: "Quotations",
    empty: "இன்னும் quotation இல்லை. ஒரு estimate-ல் தொடங்குங்க.",
    startEstimate: "Estimate தொடங்கு",
    new: "புது quotation",
    editTitle: "Quotation-ஐ திருத்து",
    number: (n) => `Quotation ${n}`,
    client: "Client",
    chooseClient: "Client-ஐ தேர்ந்தெடுங்க",
    newClient: "புது client",
    existingClient: "சேமித்த client-ஐ தேர்ந்தெடு",
    language: "Quotation மொழி",
    subject: "வேலை",
    items: "வேலை விவரம்",
    description: "விவரம்",
    unit: "அலகு",
    quantity: "அளவு",
    rate: "விலை (₹)",
    amount: "தொகை",
    addItem: "மேலும் சேர்",
    removeItem: "இதை நீக்கு",
    gst: "GST %",
    notes: "நிபந்தனைகள்",
    subtotal: "கூட்டுத்தொகை",
    gstAmount: (p) => `GST ${p}%`,
    total: "மொத்தம்",
    saveQuotation: "Quotation-ஐ சேமி",
    openPdf: "PDF-ஐ திற",
    sharePdf: "PDF file-ஐ பகிர்",
    shareUnsupported: "இந்த browser-ல் file பகிர முடியாது. PDF-ஐ திறந்து அங்கிருந்து அனுப்புங்க.",
    shareAgain: "PDF தயார். பகிர தட்டுங்க",
    shareFailed: "PDF வரவில்லை. Internet-ஐ சரிபார்த்து மறுபடியும் முயற்சி செய்யுங்க.",
    sendWhatsApp: "WhatsApp-ல் link அனுப்பு",
    linkNote: "இந்த link login இல்லாமல் PDF-ஐ திறக்கும். 14 நாளுக்குப் பிறகு வேலை செய்யாது.",
    status: "நிலை",
    statuses: { draft: "வரைவு", sent: "அனுப்பியது", accepted: "ஏற்றது", rejected: "மறுத்தது" },
    acceptedLocked: "ஏற்ற quotation-ஐ திருத்த முடியாது. முதலில் நிலையை மாத்துங்க.",
  },
  units: {
    sqft: "சதுர அடி",
    cft: "கன அடி",
    rft: "நீள அடி",
    bag: "மூட்டை",
    kg: "கிலோ",
    nos: "nos",
    day: "நாள்",
    ls: "மொத்தமாக",
  },
  doc: {
    title: "விலைப்புள்ளி (Quotation)",
    number: "எண்",
    date: "தேதி",
    to: "பெறுநர்",
    subject: "வேலை",
    item: "விவரம்",
    unit: "அலகு",
    quantity: "அளவு",
    rate: "விலை",
    amount: "தொகை",
    subtotal: "கூட்டுத்தொகை",
    gst: "GST",
    total: "மொத்தம்",
    terms: "நிபந்தனைகள்",
    signature: "கையொப்பம்",
    defaultTerms:
      "இந்த quotation 15 நாட்களுக்கு செல்லுபடியாகும்.\nPlan அல்லது பொருட்கள் மாறினால் தொகையும் மாறலாம்.",
    defaultSubject: (area, floors) => `வீடு கட்டுமானம், ${area} சதுர அடி, ${floors}`,
    defaultItem: (quality) => `பொருள் மற்றும் கூலியுடன் கட்டுமானம், ${quality}`,
    message: (p) =>
      `வணக்கம் ${p.client},\n\n${p.business} அனுப்பும் quotation எண் ${p.number}.\nமொத்தம்: ${p.total}\n\n${p.link}\n\nசந்தேகம் இருந்தால் message பண்ணுங்க.`,
  },
  errors: {
    invalid: "விவரங்களை சரிபார்த்து மறுபடியும் முயற்சி செய்யுங்க.",
    unexpected: "சேமிக்க முடியவில்லை. Internet-ஐ சரிபார்த்து மறுபடியும் முயற்சி செய்யுங்க.",
    credentials: "Email அல்லது password தவறு.",
    emailTaken: "இந்த email-ல் ஏற்கனவே account இருக்கு. Login செய்யுங்க.",
    passwordShort: "Password குறைந்தது 10 எழுத்துகள் இருக்கணும்.",
    tooMany: "பல முறை முயற்சி செஞ்சிட்டீங்க. ஒரு நிமிடம் கழித்து முயற்சி செய்யுங்க.",
    phone: "சரியான phone number கொடுங்க. உதாரணம்: 98765 43210.",
    gstin: "15 எழுத்து GSTIN கொடுங்க, அல்லது காலியாக விடுங்க.",
    logo: "200 KB-க்குள் PNG அல்லது JPEG கொடுங்க.",
    client: "Client-ஐ தேர்ந்தெடுங்க, அல்லது புது client பெயரை கொடுங்க.",
    items: "ஒவ்வொரு வேலைக்கும் விவரம், அளவு, விலை வேண்டும்.",
    notFound: "இந்த பக்கம் அல்லது விவரம் இல்லை.",
    linkExpired: "இந்த link காலாவதி ஆகிவிட்டது. உங்க contractor-ஐ மறுபடியும் அனுப்பச் சொல்லுங்க.",
  },
};

export default ta;
````

### src/lib/auth-client.ts

Added: lines 1-5.

````ts
"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
````

### src/lib/config.ts

Added: lines 1-4.

````ts
/** Working name. Change it here and it changes everywhere. */
export const APP_NAME = "Kanakku";
export const SHARE_LINK_DAYS = 14;
export const LOGO_MAX_BYTES = 200 * 1024;
````

### src/lib/estimate.ts

Added: lines 1-72.

````ts
import { z } from "zod";
import { lineAmount } from "./money";
import {
  MATERIALS,
  MATERIAL_UNIT,
  QUALITIES,
  type Material,
  type RateCard,
  type Unit,
} from "./rates";

export const AREA_MIN = 100;
export const AREA_MAX = 10_000;
export const FLOORS_MAX = 4;

export const estimateInputSchema = z.object({
  /** Built-up area of one floor, in sq.ft */
  areaPerFloor: z.number().int().min(AREA_MIN).max(AREA_MAX),
  /** 1 = ground floor only */
  floors: z.number().int().min(1).max(FLOORS_MAX),
  quality: z.enum(QUALITIES),
});
export type EstimateInput = z.infer<typeof estimateInputSchema>;

export type MaterialLine = {
  material: Material;
  unit: Unit;
  quantity: number;
  ratePaise: number;
  amountPaise: number;
};

export type EstimateResult = {
  totalArea: number;
  costPaise: number;
  costLowPaise: number;
  costHighPaise: number;
  materials: MaterialLine[];
  materialsPaise: number;
};

/** Whole units, rounded up. The inner rounding stops float noise adding an extra bag. */
function wholeUnits(value: number): number {
  return Math.ceil(Math.round(value * 1000) / 1000);
}

export function calculateEstimate(input: EstimateInput, rates: RateCard): EstimateResult {
  const totalArea = input.areaPerFloor * input.floors;
  const costPaise = totalArea * rates.costPerSqft[input.quality];
  const spread = Math.round((costPaise * rates.rangePercent) / 100);

  const materials = MATERIALS.map((material): MaterialLine => {
    const { perSqft, ratePaise } = rates.materials[material];
    const quantity = wholeUnits(totalArea * perSqft);
    return {
      material,
      unit: MATERIAL_UNIT[material],
      quantity,
      ratePaise,
      amountPaise: lineAmount(quantity * 1000, ratePaise),
    };
  });

  return {
    totalArea,
    costPaise,
    costLowPaise: costPaise - spread,
    costHighPaise: costPaise + spread,
    materials,
    materialsPaise: materials.reduce((sum, line) => sum + line.amountPaise, 0),
  };
}
````

### src/lib/money.ts

Added: lines 1-54.

````ts
/** Money is held as integer paise. Quantities have at most 3 decimals. */

function parseScaled(input: string, decimals: number): number | null {
  const text = input.replace(/[,\s₹]/g, "");
  if (!new RegExp(`^\\d{1,9}(\\.\\d{1,${decimals}})?$`).test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole + fraction.padEnd(decimals, "0"));
}

export const parseRupees = (input: string) => parseScaled(input, 2);
/** Returns thousandths: "1.5" -> 1500 */
export const parseQuantityMilli = (input: string) => parseScaled(input, 3);

/** quantity x rate, rounded half up to the paisa. BigInt because the product can pass 2^53. */
export function lineAmount(quantityMilli: number, ratePaise: number): number {
  return Number((BigInt(quantityMilli) * BigInt(ratePaise) + BigInt(500)) / BigInt(1000));
}

export function percentOf(paise: number, percent: number): number {
  return Number((BigInt(paise) * BigInt(percent) + BigInt(50)) / BigInt(100));
}

export function formatRupees(paise: number): string {
  const fractionDigits = paise % 100 === 0 ? 0 : 2;
  return (
    "₹" +
    new Intl.NumberFormat("en-IN", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(paise / 100)
  );
}

export function formatNumber(value: number, maximumFractionDigits = 3): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits }).format(value);
}

/** Paise as a plain string for an input box: 42000 -> "420" */
export function paiseToInput(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

export type LargeUnit = "none" | "lakh" | "crore";

/** Contractors quote in lakh and crore. Both ends of a range share the unit of the larger one. */
export function largeRange(lowPaise: number, highPaise: number) {
  const LAKH = 100_000_00;
  const unit: LargeUnit =
    highPaise >= 100 * LAKH ? "crore" : highPaise >= LAKH ? "lakh" : "none";
  const divisor = unit === "crore" ? 100 * LAKH : unit === "lakh" ? LAKH : 100;
  const digits = unit === "crore" ? 2 : unit === "lakh" ? 1 : 0;
  const show = (paise: number) => formatNumber(paise / divisor, digits);
  return { low: show(lowPaise), high: show(highPaise), unit };
}
````

### src/lib/phone.ts

Added: lines 1-11.

````ts
/** Digits with country code, as wa.me expects. Ten digits are taken as an Indian mobile. */
export function toWhatsAppNumber(input: string): string | null {
  let digits = input.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10) digits = "91" + digits;
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

export function whatsAppUrl(text: string, phone?: string | null): string {
  const number = phone ? toWhatsAppNumber(phone) : null;
  return `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
}
````

### src/lib/rates.ts

Added: lines 1-55.

````ts
import { z } from "zod";

export const QUALITIES = ["basic", "standard", "premium"] as const;
export type Quality = (typeof QUALITIES)[number];

export const MATERIALS = ["cement", "steel", "sand", "aggregate", "bricks"] as const;
export type Material = (typeof MATERIALS)[number];

export const UNITS = ["sqft", "cft", "rft", "bag", "kg", "nos", "day", "ls"] as const;
export type Unit = (typeof UNITS)[number];

export const MATERIAL_UNIT: Record<Material, Unit> = {
  cement: "bag",
  steel: "kg",
  sand: "cft",
  aggregate: "cft",
  bricks: "nos",
};

const paise = z.number().int().min(0).max(100_000_000_00);
const materialRate = z.object({
  /** Thumb rule: quantity needed for one sq.ft of built-up area. */
  perSqft: z.number().min(0).max(1000),
  ratePaise: paise,
});

export const rateCardSchema = z.object({
  costPerSqft: z.object({ basic: paise, standard: paise, premium: paise }),
  /** The cost range shown is the total plus or minus this percentage. */
  rangePercent: z.number().int().min(0).max(50),
  materials: z.object({
    cement: materialRate,
    steel: materialRate,
    sand: materialRate,
    aggregate: materialRate,
    bricks: materialRate,
  }),
});
export type RateCard = z.infer<typeof rateCardSchema>;

/**
 * SAMPLE VALUES, not market rates. Common thumb rules for a framed house, with round prices.
 * The screens say so, and each contractor is asked to enter their own.
 */
export const SAMPLE_RATES: RateCard = {
  costPerSqft: { basic: 2000_00, standard: 2400_00, premium: 3000_00 },
  rangePercent: 8,
  materials: {
    cement: { perSqft: 0.4, ratePaise: 420_00 },
    steel: { perSqft: 4, ratePaise: 70_00 },
    sand: { perSqft: 1.8, ratePaise: 60_00 },
    aggregate: { perSqft: 1.35, ratePaise: 45_00 },
    bricks: { perSqft: 8, ratePaise: 10_00 },
  },
};
````

### src/lib/run-action.ts

Added: lines 1-15.

````ts
import { unstable_rethrow } from "next/navigation";
import type { ActionState } from "@/server/actions";

/**
 * Calls a server action from the browser. If the connection drops, returns a message to show
 * instead of replacing the page with an error screen. Redirects pass through to Next.js.
 */
export async function runAction(call: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    return (await call()) ?? {};
  } catch (error) {
    unstable_rethrow(error);
    return { error: "unexpected" };
  }
}
````

### src/lib/validation.ts

Added: lines 1-53.

````ts
import { z } from "zod";
import { UNITS } from "./rates";

export const LOCALES = ["ta", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const QUOTATION_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

const text = (max: number) => z.string().trim().max(max);
export const phoneSchema = text(20).regex(/^[+\d][\d\s-]{7,}$/);

export const clientSchema = z.object({
  name: text(120).min(1),
  phone: z.union([phoneSchema, z.literal("")]),
  address: text(500),
});
export type ClientInput = z.infer<typeof clientSchema>;

export const profileSchema = z.object({
  name: text(120).min(1),
  phone: phoneSchema,
  address: text(500),
  gstin: z.union([
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/),
    z.literal(""),
  ]),
  language: z.enum(LOCALES),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const quotationItemSchema = z.object({
  description: text(500).min(1),
  unit: z.enum(UNITS),
  quantityMilli: z.number().int().min(1).max(999_999_999_999),
  ratePaise: z.number().int().min(0).max(99_999_999_999),
});

export const quotationSchema = z.object({
  clientId: z.uuid().nullable(),
  newClient: clientSchema.nullable(),
  estimateId: z.uuid().nullable(),
  language: z.enum(LOCALES),
  subject: text(200).min(1),
  notes: text(3000),
  gstPercent: z.number().int().min(0).max(40),
  items: z.array(quotationItemSchema).min(1).max(100),
});
export type QuotationInput = z.infer<typeof quotationSchema>;
````

### src/server/actions.ts

Added: lines 1-183.

````ts
"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { getDictionary, LOCALE_COOKIE, type ErrorKey } from "@/i18n";
import { getLocale } from "@/i18n/server";
import { LOGO_MAX_BYTES, SHARE_LINK_DAYS } from "@/lib/config";
import { estimateInputSchema, type EstimateInput } from "@/lib/estimate";
import { formatRupees } from "@/lib/money";
import { whatsAppUrl } from "@/lib/phone";
import { rateCardSchema, type RateCard } from "@/lib/rates";
import {
  clientSchema,
  LOCALES,
  profileSchema,
  QUOTATION_STATUSES,
  quotationSchema,
  type QuotationInput,
} from "@/lib/validation";
import * as data from "./data";
import { env } from "./env";
import { logoToDataUrl } from "./logo";
import { getUser, requireOrg } from "./session";

export type ActionState = { error?: ErrorKey; saved?: boolean };

/** Picks the most useful message for a failed form. */
function errorFor(error: z.ZodError): ErrorKey {
  const fields = error.issues.map((issue) => issue.path[0]);
  if (fields.includes("phone")) return "phone";
  if (fields.includes("gstin")) return "gstin";
  if (fields.includes("items")) return "items";
  if (fields.includes("newClient")) {
    return error.issues.some((issue) => issue.path[1] === "phone") ? "phone" : "client";
  }
  return "invalid";
}

const uuid = z.uuid();
const field = (form: FormData, name: string) => String(form.get(name) ?? "");

export async function setLanguage(form: FormData) {
  const locale = z.enum(LOCALES).parse(form.get("locale"));
  (await cookies()).set(LOCALE_COOKIE, locale, {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/", "layout");
}

export async function setupOrganisation(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (await data.getOrganisationForUser(db, user.id)) redirect("/app");

  const parsed = profileSchema.pick({ name: true, phone: true }).safeParse({
    name: field(form, "name"),
    phone: field(form, "phone"),
  });
  if (!parsed.success) return { error: errorFor(parsed.error) };
  await data.createOrganisation(db, user.id, { ...parsed.data, language: await getLocale() });
  redirect("/app");
}

export async function saveProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = profileSchema.safeParse({
    name: field(form, "name"),
    phone: field(form, "phone"),
    address: field(form, "address"),
    gstin: field(form, "gstin"),
    language: field(form, "language"),
  });
  if (!parsed.success) return { error: errorFor(parsed.error) };

  let logo: string | null | undefined; // undefined leaves the saved logo as it is
  const file = form.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > LOGO_MAX_BYTES) return { error: "logo" };
    logo = logoToDataUrl(new Uint8Array(await file.arrayBuffer()));
    if (!logo) return { error: "logo" };
  } else if (form.get("removeLogo")) {
    logo = null;
  }
  await data.updateProfile(db, org.id, { ...parsed.data, logo });
  revalidatePath("/app", "layout");
  return { saved: true };
}

export async function saveRates(values: RateCard): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = rateCardSchema.safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  await data.saveRateCard(db, org.id, parsed.data);
  revalidatePath("/app", "layout");
  return { saved: true };
}

export async function saveClient(
  id: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = clientSchema.safeParse({
    name: field(form, "name"),
    phone: field(form, "phone"),
    address: field(form, "address"),
  });
  if (!parsed.success) return { error: errorFor(parsed.error) };
  try {
    if (id) await data.updateClient(db, org.id, uuid.parse(id), parsed.data);
    else await data.createClient(db, org.id, parsed.data);
  } catch (error) {
    if (error instanceof data.NotFoundError) return { error: "notFound" };
    throw error;
  }
  revalidatePath("/app", "layout");
  return { saved: true };
}

export async function startQuotation(input: EstimateInput) {
  const org = await requireOrg();
  const estimate = await data.createEstimate(db, org.id, estimateInputSchema.parse(input));
  redirect(`/app/quotations/new?estimate=${estimate.id}`);
}

export async function saveQuotation(
  id: string | null,
  input: QuotationInput,
): Promise<ActionState> {
  const org = await requireOrg();
  const parsed = quotationSchema.safeParse(input);
  if (!parsed.success) return { error: errorFor(parsed.error) };
  if (!parsed.data.clientId && !parsed.data.newClient) return { error: "client" };

  let savedId = id;
  try {
    if (id) await data.updateQuotation(db, org.id, uuid.parse(id), parsed.data);
    else savedId = (await data.createQuotation(db, org.id, parsed.data)).id;
  } catch (error) {
    if (error instanceof data.NotFoundError) return { error: "notFound" };
    if (error instanceof data.LockedError) return { error: "invalid" };
    throw error;
  }
  revalidatePath("/app", "layout");
  redirect(`/app/quotations/${savedId}`);
}

export async function changeStatus(id: string, form: FormData) {
  const org = await requireOrg();
  const status = z.enum(QUOTATION_STATUSES).parse(form.get("status"));
  await data.setQuotationStatus(db, org.id, uuid.parse(id), status);
  revalidatePath("/app", "layout");
}

export async function sendOnWhatsApp(id: string) {
  const org = await requireOrg();
  const full = await data.getQuotation(db, org.id, uuid.parse(id));
  if (!full) throw new data.NotFoundError();

  const token = await data.shareQuotation(
    db,
    org.id,
    id,
    randomBytes(24).toString("base64url"),
    new Date(Date.now() + SHARE_LINK_DAYS * 24 * 60 * 60 * 1000),
  );
  revalidatePath("/app", "layout");
  const message = getDictionary(full.quotation.language).doc.message({
    client: full.client.name,
    business: org.name,
    number: full.quotation.number,
    total: formatRupees(full.quotation.totalPaise),
    link: new URL(`/s/${token}`, env.BETTER_AUTH_URL).href,
  });
  redirect(whatsAppUrl(message, full.client.phone));
}
````

### src/server/auth.ts

Added: lines 1-13.

````ts
import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "./env";

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
});
````

### src/server/data.ts

Added: lines 1-301.

````ts
import { and, desc, eq, gt, sql } from "drizzle-orm";
import * as s from "@/db/schema";
import type { Db } from "@/db/types";
import { calculateEstimate, type EstimateInput } from "@/lib/estimate";
import { lineAmount, percentOf } from "@/lib/money";
import { SAMPLE_RATES, type RateCard } from "@/lib/rates";
import type {
  ClientInput,
  Locale,
  ProfileInput,
  QuotationInput,
  QuotationStatus,
} from "@/lib/validation";

/**
 * All reads and writes of business data. Every function takes the caller's organisation id,
 * which must come from the session (see session.ts), and filters on it.
 * A record from another organisation behaves exactly like one that does not exist.
 */

export class NotFoundError extends Error {}
export class LockedError extends Error {}

// ---------- Organisation ----------

export async function createOrganisation(
  db: Db,
  userId: string,
  input: { name: string; phone: string; language: Locale },
) {
  return db.transaction(async (tx) => {
    const [org] = await tx.insert(s.organisation).values(input).returning();
    await tx.insert(s.member).values({ orgId: org.id, userId, role: "owner" });
    await tx.insert(s.rateCard).values({ orgId: org.id, values: SAMPLE_RATES });
    return org;
  });
}

export async function getOrganisationForUser(db: Db, userId: string) {
  const [row] = await db
    .select({ org: s.organisation, role: s.member.role })
    .from(s.member)
    .innerJoin(s.organisation, eq(s.organisation.id, s.member.orgId))
    .where(eq(s.member.userId, userId));
  return row ?? null;
}

export async function updateProfile(
  db: Db,
  orgId: string,
  input: ProfileInput & { logo?: string | null },
) {
  await db.update(s.organisation).set(input).where(eq(s.organisation.id, orgId));
}

export async function getRateCard(db: Db, orgId: string) {
  const [row] = await db.select().from(s.rateCard).where(eq(s.rateCard.orgId, orgId));
  if (!row) throw new NotFoundError();
  return row;
}

export async function saveRateCard(db: Db, orgId: string, values: RateCard) {
  await db
    .update(s.rateCard)
    .set({ values, customised: true })
    .where(eq(s.rateCard.orgId, orgId));
}

// ---------- Clients ----------

export async function listClients(db: Db, orgId: string) {
  return db
    .select()
    .from(s.client)
    .where(eq(s.client.orgId, orgId))
    .orderBy(desc(s.client.createdAt));
}

export async function getClient(db: Db, orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(s.client)
    .where(and(eq(s.client.orgId, orgId), eq(s.client.id, id)));
  return row ?? null;
}

export async function createClient(db: Db, orgId: string, input: ClientInput) {
  const [row] = await db
    .insert(s.client)
    .values({ ...input, orgId })
    .returning();
  return row;
}

export async function updateClient(db: Db, orgId: string, id: string, input: ClientInput) {
  const rows = await db
    .update(s.client)
    .set(input)
    .where(and(eq(s.client.orgId, orgId), eq(s.client.id, id)))
    .returning({ id: s.client.id });
  if (rows.length === 0) throw new NotFoundError();
}

// ---------- Estimates ----------

/** Recalculates on the server with the saved rates. Totals from the browser are never trusted. */
export async function createEstimate(db: Db, orgId: string, input: EstimateInput) {
  const { values: rates } = await getRateCard(db, orgId);
  const [row] = await db
    .insert(s.estimate)
    .values({ orgId, input, rates, result: calculateEstimate(input, rates) })
    .returning();
  return row;
}

export async function getEstimate(db: Db, orgId: string, id: string) {
  const [row] = await db
    .select()
    .from(s.estimate)
    .where(and(eq(s.estimate.orgId, orgId), eq(s.estimate.id, id)));
  return row ?? null;
}

// ---------- Quotations ----------

function priceItems(orgId: string, quotationId: string, items: QuotationInput["items"]) {
  return items.map((item, position) => ({
    orgId,
    quotationId,
    position,
    description: item.description,
    unit: item.unit,
    quantity: (item.quantityMilli / 1000).toFixed(3),
    ratePaise: item.ratePaise,
    amountPaise: lineAmount(item.quantityMilli, item.ratePaise),
  }));
}

export function quotationTotals(
  items: { quantityMilli: number; ratePaise: number }[],
  gstPercent: number,
) {
  const subtotalPaise = items.reduce(
    (sum, item) => sum + lineAmount(item.quantityMilli, item.ratePaise),
    0,
  );
  const gstPaise = percentOf(subtotalPaise, gstPercent);
  return { subtotalPaise, gstPaise, totalPaise: subtotalPaise + gstPaise };
}

/** Uses the chosen client if it belongs to this organisation, otherwise adds the new one. */
async function resolveClient(db: Db, orgId: string, input: QuotationInput) {
  if (input.clientId) {
    const existing = await getClient(db, orgId, input.clientId);
    if (existing) return existing.id;
  } else if (input.newClient) {
    return (await createClient(db, orgId, input.newClient)).id;
  }
  throw new NotFoundError();
}

export async function createQuotation(db: Db, orgId: string, input: QuotationInput) {
  return db.transaction(async (tx) => {
    const clientId = await resolveClient(tx, orgId, input);
    const source = input.estimateId ? await getEstimate(tx, orgId, input.estimateId) : null;
    if (input.estimateId && !source) throw new NotFoundError();

    // The row lock from this update keeps numbers unique when two people save at once.
    const [{ number }] = await tx
      .update(s.organisation)
      .set({ lastQuotationNumber: sql`${s.organisation.lastQuotationNumber} + 1` })
      .where(eq(s.organisation.id, orgId))
      .returning({ number: s.organisation.lastQuotationNumber });

    const [row] = await tx
      .insert(s.quotation)
      .values({
        orgId,
        number,
        clientId,
        estimateId: source?.id ?? null,
        rates: source?.rates ?? null,
        language: input.language,
        subject: input.subject,
        notes: input.notes,
        gstPercent: input.gstPercent,
        ...quotationTotals(input.items, input.gstPercent),
      })
      .returning();
    await tx.insert(s.quotationItem).values(priceItems(orgId, row.id, input.items));
    return row;
  });
}

export async function updateQuotation(db: Db, orgId: string, id: string, input: QuotationInput) {
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ status: s.quotation.status })
      .from(s.quotation)
      .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)))
      .for("update");
    if (!current) throw new NotFoundError();
    if (current.status === "accepted") throw new LockedError();

    const clientId = await resolveClient(tx, orgId, input);
    await tx
      .update(s.quotation)
      .set({
        clientId,
        language: input.language,
        subject: input.subject,
        notes: input.notes,
        gstPercent: input.gstPercent,
        ...quotationTotals(input.items, input.gstPercent),
      })
      .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)));
    await tx
      .delete(s.quotationItem)
      .where(and(eq(s.quotationItem.orgId, orgId), eq(s.quotationItem.quotationId, id)));
    await tx.insert(s.quotationItem).values(priceItems(orgId, id, input.items));
  });
}

export async function setQuotationStatus(
  db: Db,
  orgId: string,
  id: string,
  status: QuotationStatus,
) {
  const rows = await db
    .update(s.quotation)
    .set({ status })
    .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)))
    .returning({ id: s.quotation.id });
  if (rows.length === 0) throw new NotFoundError();
}

export async function listQuotations(db: Db, orgId: string) {
  return db
    .select({
      id: s.quotation.id,
      number: s.quotation.number,
      subject: s.quotation.subject,
      status: s.quotation.status,
      totalPaise: s.quotation.totalPaise,
      clientName: s.client.name,
    })
    .from(s.quotation)
    .innerJoin(s.client, eq(s.client.id, s.quotation.clientId))
    .where(eq(s.quotation.orgId, orgId))
    .orderBy(desc(s.quotation.number));
}

export async function getQuotation(db: Db, orgId: string, id: string) {
  const [row] = await db
    .select({ quotation: s.quotation, client: s.client, org: s.organisation })
    .from(s.quotation)
    .innerJoin(s.client, eq(s.client.id, s.quotation.clientId))
    .innerJoin(s.organisation, eq(s.organisation.id, s.quotation.orgId))
    .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)));
  if (!row) return null;
  const items = await db
    .select()
    .from(s.quotationItem)
    .where(and(eq(s.quotationItem.orgId, orgId), eq(s.quotationItem.quotationId, id)))
    .orderBy(s.quotationItem.position);
  return { ...row, items };
}
export type FullQuotation = NonNullable<Awaited<ReturnType<typeof getQuotation>>>;

// ---------- Links sent to clients ----------

/** Marks a draft as sent and returns a working link token, extending the expiry each time. */
export async function shareQuotation(
  db: Db,
  orgId: string,
  id: string,
  newToken: string,
  expiresAt: Date,
) {
  const [row] = await db
    .update(s.quotation)
    .set({
      shareToken: sql`coalesce(${s.quotation.shareToken}, ${newToken})`,
      shareExpiresAt: expiresAt,
      status: sql`case when ${s.quotation.status} = 'draft' then 'sent' else ${s.quotation.status} end`,
    })
    .where(and(eq(s.quotation.orgId, orgId), eq(s.quotation.id, id)))
    .returning({ token: s.quotation.shareToken });
  if (!row?.token) throw new NotFoundError();
  return row.token;
}

/** The only lookup without an organisation id: the unguessable token stands in for it. */
export async function getSharedQuotation(db: Db, token: string, now = new Date()) {
  const [row] = await db
    .select({ id: s.quotation.id, orgId: s.quotation.orgId })
    .from(s.quotation)
    .where(and(eq(s.quotation.shareToken, token), gt(s.quotation.shareExpiresAt, now)));
  return row ? getQuotation(db, row.orgId, row.id) : null;
}
````

### src/server/env.ts

Added: lines 1-11.

````ts
import "server-only";
import { z } from "zod";

export const env = z
  .object({
    DATABASE_URL: z.url(),
    /** Public address of the app. Used for login cookies and for links sent to clients. */
    BETTER_AUTH_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
  })
  .parse(process.env);
````

### src/server/logo.ts

Added: lines 1-13.

````ts
import { LOGO_MAX_BYTES } from "@/lib/config";

/** Checks the real file bytes, not the claimed type. SVG is refused because it can carry scripts. */
export function logoToDataUrl(bytes: Uint8Array): string | null {
  if (bytes.length > LOGO_MAX_BYTES) return null;
  const startsWith = (...magic: number[]) => magic.every((byte, i) => bytes[i] === byte);
  const type = startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
    ? "image/png"
    : startsWith(0xff, 0xd8, 0xff)
      ? "image/jpeg"
      : null;
  return type && `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}
````

### src/server/session.ts

Added: lines 1-25.

````ts
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { auth } from "./auth";
import { getOrganisationForUser } from "./data";

export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/** The logged-in user's organisation. The only source of organisation ids in the app. */
export const getMembership = cache(async () => {
  const user = await getUser();
  return user ? getOrganisationForUser(db, user.id) : null;
});

export async function requireOrg() {
  if (!(await getUser())) redirect("/login");
  const membership = await getMembership();
  if (!membership) redirect("/setup");
  return membership.org;
}
````

### src/server/pdf/html.ts

Added: lines 1-101.

````ts
import { getDictionary } from "@/i18n";
import { formatNumber, formatRupees } from "@/lib/money";
import type { FullQuotation } from "@/server/data";

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escape = (value: string) => value.replace(/[&<>"']/g, (char) => ENTITIES[char]);
const lines = (value: string) => escape(value).replace(/\r?\n/g, "<br>");

/** Builds the printed quotation. All text from users goes through escape(). */
export function quotationHtml({ quotation, client, org, items }: FullQuotation, fontCss = "") {
  const dictionary = getDictionary(quotation.language);
  const t = dictionary.doc;
  const date = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(quotation.createdAt);
  const total = (label: string, paise: number, className = "") =>
    `<tr class="${className}"><td>${escape(label)}</td><td>${formatRupees(paise)}</td></tr>`;

  return `<!doctype html>
<html lang="${quotation.language}"><head><meta charset="utf-8">
<title>${escape(t.title)} ${quotation.number}</title>
<style>
${fontCss}
@page { size: A4; margin: 16mm 15mm 18mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 10.5pt/1.5 "Noto Sans", "Noto Sans Tamil", sans-serif; color: #16262e; overflow-wrap: anywhere; }
header { display: flex; justify-content: space-between; gap: 10mm; padding-bottom: 5mm; border-bottom: 1.2mm solid #0b4f9e; }
.business { display: flex; gap: 5mm; }
.business img { max-width: 32mm; max-height: 20mm; object-fit: contain; }
.business b { font-size: 15pt; line-height: 1.3; }
.meta { text-align: right; white-space: nowrap; }
h1 { margin: 0 0 1mm; font-size: 13pt; line-height: 1.4; }
.parties { margin: 6mm 0; }
.parties p { margin: 0 0 3mm; }
.label { color: #51636b; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
.items th { text-align: left; background: #e6eaeb; font-weight: 700; }
.items th, .items td { padding: 2mm; border-bottom: .2mm solid #b3bfc3; vertical-align: top; }
.items .n { text-align: right; white-space: nowrap; }
.items .u { white-space: nowrap; }
.totals { width: 85mm; margin: 4mm 0 0 auto; break-inside: avoid; }
.totals td { padding: 1.2mm 2mm; }
.totals td:last-child { text-align: right; white-space: nowrap; }
.totals .grand td { font-size: 13pt; font-weight: 700; border-top: .5mm solid #16262e; }
.terms { margin-top: 8mm; }
.terms b { display: block; }
.signature { margin-top: 20mm; text-align: right; }
/* Never leave the signature alone on the last page. */
.closing { break-inside: avoid; }
</style></head><body>
<header>
  <div class="business">
    ${org.logo ? `<img src="${escape(org.logo)}" alt="">` : ""}
    <div><b>${escape(org.name)}</b><br>${lines(org.address)}${org.address ? "<br>" : ""}${escape(org.phone)}${
      org.gstin ? `<br>GSTIN ${escape(org.gstin)}` : ""
    }</div>
  </div>
  <div class="meta"><h1>${escape(t.title)}</h1>${escape(t.number)} ${quotation.number}<br>${escape(t.date)}: ${date}</div>
</header>
<section class="parties">
  <p><span class="label">${escape(t.to)}</span><br><b>${escape(client.name)}</b>${
    client.address ? `<br>${lines(client.address)}` : ""
  }${client.phone ? `<br>${escape(client.phone)}` : ""}</p>
  <p><span class="label">${escape(t.subject)}</span><br><b>${escape(quotation.subject)}</b></p>
</section>
<table class="items"><thead><tr>
  <th>${escape(t.item)}</th><th class="n">${escape(t.quantity)}</th><th>${escape(t.unit)}</th>
  <th class="n">${escape(t.rate)}</th><th class="n">${escape(t.amount)}</th>
</tr></thead><tbody>
${items
  .map(
    (item) => `<tr><td>${lines(item.description)}</td><td class="n">${formatNumber(Number(item.quantity))}</td>
  <td class="u">${escape(dictionary.units[item.unit])}</td><td class="n">${formatRupees(item.ratePaise)}</td>
  <td class="n">${formatRupees(item.amountPaise)}</td></tr>`,
  )
  .join("\n")}
</tbody></table>
<table class="totals"><tbody>
${
  quotation.gstPercent > 0
    ? total(t.subtotal, quotation.subtotalPaise) +
      total(`${t.gst} ${quotation.gstPercent}%`, quotation.gstPaise)
    : ""
}
${total(t.total, quotation.totalPaise, "grand")}
</tbody></table>
<div class="closing">
${quotation.notes ? `<section class="terms"><b>${escape(t.terms)}</b>${lines(quotation.notes)}</section>` : ""}
<div class="signature">${escape(t.signature)}<br>${escape(org.name)}</div>
</div>
</body></html>`;
}
````

### src/server/pdf/render.ts

Added: lines 1-61.

````ts
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright";
import type { FullQuotation } from "@/server/data";
import { quotationHtml } from "./html";

/** Fonts are embedded in the page so the PDF looks the same on any server. */
const FONTS = [
  // ₹ is in latin-ext
  { family: "Noto Sans", file: "noto-sans/files/noto-sans-latin", range: "U+0000-00FF,U+2000-206F" },
  { family: "Noto Sans", file: "noto-sans/files/noto-sans-latin-ext", range: "U+0100-02BA,U+20A0-20C0" },
  { family: "Noto Sans Tamil", file: "noto-sans-tamil/files/noto-sans-tamil-tamil", range: "U+0B82-0BFA,U+200C-200D,U+25CC" },
];

async function loadFontCss() {
  const faces = FONTS.flatMap((font) =>
    [400, 700].map(async (weight) => {
      const file = path.join(process.cwd(), "node_modules/@fontsource", `${font.file}-${weight}-normal.woff2`);
      const base64 = (await readFile(file)).toString("base64");
      return `@font-face{font-family:"${font.family}";font-weight:${weight};unicode-range:${font.range};src:url(data:font/woff2;base64,${base64}) format("woff2")}`;
    }),
  );
  return (await Promise.all(faces)).join("\n");
}

// One browser is kept open and reused. It is started again if it has gone away.
const store = globalThis as unknown as { browser?: Promise<Browser>; fontCss?: Promise<string> };

async function getBrowser() {
  const current = await store.browser?.catch(() => undefined);
  if (current?.isConnected()) return current;
  store.browser = chromium.launch();
  return store.browser;
}

export async function renderQuotationPdf(data: FullQuotation): Promise<Buffer> {
  store.fontCss ??= loadFontCss();
  const [browser, fontCss] = await Promise.all([getBrowser(), store.fontCss]);
  // Scripts and network are off: the page is only our own escaped HTML.
  const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
  try {
    const page = await context.newPage();
    await page.setContent(quotationHtml(data, fontCss), { waitUntil: "load", timeout: 15_000 });
    return await page.pdf({ preferCSSPageSize: true, printBackground: true });
  } finally {
    await context.close();
  }
}

export async function quotationPdfResponse(data: FullQuotation) {
  const pdf = await renderQuotationPdf(data);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="quotation-${data.quotation.number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
````

### tests/empty.ts

Added: lines 1-1.

````ts
export {};
````

### tests/e2e/enquiry-to-quotation.test.ts

Added: lines 1-310.

````ts
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { afterAll, beforeAll, expect, it } from "vitest";

const BASE = process.env.E2E_URL!;
const OUT = "test-results";
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: BASE };

let browser: Browser;
let owner: BrowserContext;
let page: Page;
let quotationUrl: string;
const problems: string[] = [];

/** Saves a picture for checking by eye, and fails if the page scrolls sideways. */
async function shot(name: string) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow, `${name} is wider than the phone screen`).toBeLessThanOrEqual(0);
}

function watch(target: Page) {
  target.on("pageerror", (error) => problems.push(String(error)));
  target.on("console", (message) => {
    if (message.type() === "error" && !message.text().includes("404")) problems.push(message.text());
  });
}

async function signUp(context: BrowserContext, key: string) {
  const p = await context.newPage();
  watch(p);
  await p.goto("/signup");
  await p.locator("[name=name]").fill(`Owner ${key}`);
  await p.locator("[name=email]").fill(`${key}@example.test`);
  await p.locator("[name=password]").fill("test-only-password");
  await p.locator("form button.btn-main").click();
  await p.waitForURL("**/setup");
  if (key === "a") await p.screenshot({ path: `${OUT}/11-setup.png`, fullPage: true });
  await p.locator("[name=name]").fill(`முருகன் பில்டர்ஸ் ${key}`);
  await p.locator("[name=phone]").fill("98765 43210");
  await p.locator("form button.btn-main").click();
  await p.waitForURL("**/app");
  return p;
}

beforeAll(async () => {
  mkdirSync(OUT, { recursive: true });
  browser = await chromium.launch();
  owner = await browser.newContext(phone);
});
afterAll(() => browser?.close());

it("shows a working estimate before login, in both languages", async () => {
  page = await owner.newPage();
  watch(page);
  await page.goto("/");
  expect(await page.getByTestId("cost").textContent()).toBe("₹22.1 – 25.9 லட்சம்");
  await shot("1-landing-ta");

  // Dragging the tape changes the number, and typing moves the tape.
  await page.getByTestId("tape").evaluate((el) => (el.scrollLeft = 380));
  await expect.poll(() => page.locator("input[inputmode=numeric]").inputValue()).toBe("2000");
  await page.locator("input[inputmode=numeric]").fill("1234");
  await expect.poll(() => page.getByTestId("tape").evaluate((el) => el.scrollLeft)).toBeCloseTo(227, -1);
  expect(await page.locator("input[inputmode=numeric]").inputValue()).toBe("1234");

  await page.getByRole("button", { name: "English" }).click();
  await page.getByText("Main materials").waitFor();
  await shot("2-landing-en");
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await page.getByText("முக்கிய பொருட்கள்").waitFor();
  await page.close();
});

it("goes from sign-up to a saved quotation for 1000 sq.ft, ground floor", async () => {
  page = await signUp(owner, "a");
  expect(await page.getByTestId("cost").textContent()).toBe("₹22.1 – 25.9 லட்சம்");
  await shot("3-app");
  await page.getByRole("button", { name: "Quotation தயார் செய்" }).click();
  await page.waitForURL("**/quotations/new?estimate=*");

  // A rejected form keeps what was typed.
  const [name, phoneBox, address] = await page.locator("section").first().locator("input").all();
  await name.fill("செல்வி <b>&");
  await phoneBox.fill("123");
  await address.fill("12, காந்தி தெரு, மதுரை");
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.getByRole("alert").filter({ hasText: "98765 43210" }).waitFor();
  expect(await name.inputValue()).toBe("செல்வி <b>&");
  await phoneBox.fill("91234 56789");

  await page.getByRole("button", { name: "மேலும் சேர்" }).click();
  const second = page.locator("li").nth(1);
  await second.locator("textarea").fill("Compound சுவர்");
  await second.locator("input").first().fill("60.5");
  await second.locator("select").selectOption("rft");
  await second.locator("input").nth(1).fill("1,850");
  expect(await page.getByTestId("total").textContent()).toBe("₹25,11,925"); // 24,00,000 + 1,11,925
  await shot("4-form");
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.waitForURL(/quotations\/[0-9a-f-]{36}$/);
  quotationUrl = page.url();
  expect(await page.getByTestId("total").textContent()).toBe("₹25,11,925");
  await shot("5-quotation");
});

it("makes a PDF", async () => {
  const response = await owner.request.get(`${quotationUrl}/pdf`);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  const body = await response.body();
  expect(body.subarray(0, 5).toString()).toBe("%PDF-");
  writeFileSync(`${OUT}/quotation-ta.pdf`, body);
});

it("sends a WhatsApp message whose link opens without login", async () => {
  let target = "";
  await owner.route(/wa\.me/, (route) => {
    target = route.request().url();
    return route.fulfill({ body: "whatsapp" });
  });
  await page.getByRole("button", { name: "WhatsApp-ல் link அனுப்பு" }).click();
  await expect.poll(() => target).toContain("https://wa.me/919123456789?text=");
  const text = new URL(target).searchParams.get("text")!;
  expect(text).toContain("மொத்தம்: ₹25,11,925");
  const link = text.match(/http\S+\/s\/\S+/)![0];

  const stranger = await browser.newContext();
  const shared = await stranger.request.get(link);
  expect([shared.status(), shared.headers()["content-type"]]).toEqual([200, "application/pdf"]);
  expect((await stranger.request.get(`${BASE}/s/wrong`)).status()).toBe(404);
  await stranger.close();
});

it("keeps other businesses and strangers out, PDF included", async () => {
  const other = await browser.newContext(phone);
  const otherPage = await signUp(other, "b");
  expect((await other.request.get(`${quotationUrl}/pdf`)).status()).toBe(404);
  for (const path of ["", "/edit"]) {
    expect((await otherPage.goto(quotationUrl + path))?.status()).toBe(404);
    expect(await otherPage.content()).not.toContain("25,11,925");
  }
  await other.close();

  const stranger = await browser.newContext();
  const strangerPage = await stranger.newPage();
  for (const path of ["", "/edit", "/pdf"]) {
    await strangerPage.goto(quotationUrl + path);
    expect(new URL(strangerPage.url()).pathname).toBe("/login");
  }
  await stranger.close();
});

it("leaves saved quotations alone when rates change", async () => {
  await page.goto("/app/settings");
  await shot("6-settings");
  await page.locator("[name=standard]").fill("3000");
  await page.locator("section").first().locator("button").click();
  await page.locator("[role=status]").waitFor();
  await page.goto("/app");
  expect(await page.getByTestId("cost").textContent()).toBe("₹27.6 – 32.4 லட்சம்");
  await page.goto(quotationUrl);
  expect(await page.getByTestId("total").textContent()).toBe("₹25,11,925");
});

it("adds a logo, refuses a disguised file, and makes an English quotation", async () => {
  await page.goto("/app/settings");
  const file = page.locator("[name=logo]");
  await file.setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)>") });
  const save = page.locator("section").nth(1).locator("button");
  await save.click();
  await page.getByRole("alert").filter({ hasText: "PNG" }).waitFor();
  const logo = await page.locator("nav").screenshot();
  await file.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await page.locator("[name=address]").fill("5, Main Road\nMadurai");
  await page.locator("[name=gstin]").fill("33abcde1234f1z5");
  await save.click();
  await page.locator("section").nth(1).locator("img").waitFor();

  await page.goto(`${quotationUrl}/edit`);
  await page.locator("section").nth(1).locator("select").selectOption("en");
  await page.locator("section").nth(1).locator("input").fill("House construction");
  await page.locator("dl input").fill("18");
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.waitForURL(quotationUrl);
  await expect.poll(() => page.getByTestId("total").textContent()).toBe("₹29,64,071.50"); // + 18%
  writeFileSync(`${OUT}/quotation-en.pdf`, await (await owner.request.get(`${quotationUrl}/pdf`)).body());
});

it("lists clients and clears the add form after saving", async () => {
  await page.goto("/app/clients");
  const form = page.locator("section form");
  await form.locator("[name=name]").fill("Kumar");
  await form.locator("button").click();
  await page.locator("summary", { hasText: "Kumar" }).waitFor();
  await expect.poll(() => form.locator("[name=name]").inputValue()).toBe("");
  await shot("7-clients");
  await page.goto("/app/quotations");
  await shot("8-quotations");
});

it("shows a message and keeps typed values when the connection drops", async () => {
  await page.goto("/app/settings");
  await page.locator("[name=premium]").fill("3333");
  await owner.setOffline(true);
  await page.locator("section").first().locator("button").click();
  await page.locator("section").first().getByRole("alert").waitFor();
  expect(await page.locator("[name=premium]").inputValue()).toBe("3333");
  await page.locator("[name=address]").fill("Typed offline");
  await page.locator("section").nth(1).locator("button").click();
  await page.locator("section").nth(1).getByRole("alert").waitFor();
  expect(await page.locator("[name=address]").inputValue()).toBe("Typed offline");
  await owner.setOffline(false);

  await page.goto("/app");
  await owner.setOffline(true);
  await page.getByRole("button", { name: "Quotation தயார் செய்" }).click();
  await page.getByRole("alert").filter({ hasText: "Internet" }).waitFor();
  await owner.setOffline(false);
  // The browser itself logs the failed requests. That is expected here.
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes("ERR_INTERNET_DISCONNECTED")));
});

it("refuses a large photo as a logo without losing the form", async () => {
  await page.goto("/app/settings");
  await page.locator("[name=address]").fill("Still here");
  const photo = Buffer.alloc(2 * 1024 * 1024);
  photo.set([0xff, 0xd8, 0xff]);
  await page.locator("[name=logo]").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: photo });
  await page.locator("section").nth(1).locator("button").click();
  await page.getByRole("alert").filter({ hasText: "200 KB" }).waitFor();
  expect(await page.locator("[name=address]").inputValue()).toBe("Still here");
});

it("shares the PDF on a second tap when the first one took too long", async () => {
  await page.goto(quotationUrl);
  await page.evaluate(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    let calls = 0;
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      if (++calls === 1) throw new DOMException("too late", "NotAllowedError");
      shared.push(`${data!.files![0].name} ${data!.files![0].type}`);
    };
  });
  let downloads = 0;
  page.on("request", (request) => request.url().endsWith("/pdf") && downloads++);
  await page.getByRole("button", { name: "PDF file-ஐ பகிர்" }).click();
  await page.getByRole("button", { name: "PDF தயார். பகிர தட்டுங்க" }).click();
  await page.getByRole("button", { name: "PDF file-ஐ பகிர்" }).waitFor();
  expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual([
    "quotation-1.pdf application/pdf",
  ]);
  expect(downloads).toBe(1);
});

it("prints a 40-item quotation over several pages", async () => {
  await page.goto("/app/quotations/new");
  await page.locator("section").first().locator("select").selectOption({ label: "Kumar" });
  await page.locator("section").nth(1).locator("input").fill("முழு வீடு வேலை");
  const add = page.getByRole("button", { name: "மேலும் சேர்" });
  for (let i = 0; i < 40; i++) {
    if (i > 0) await add.click();
    const item = page.locator("li").nth(i);
    await item.locator("textarea").fill(`${i + 1}. சுவர் பூச்சு வேலை, சிமெண்ட் மற்றும் மணல் கலவையுடன், உள் மற்றும் வெளிப் பக்கம்`);
    await item.locator("input").first().fill("10");
    await item.locator("input").nth(1).fill("100");
  }
  await page.getByRole("button", { name: "Quotation-ஐ சேமி" }).click();
  await page.waitForURL(/quotations\/[0-9a-f-]{36}$/);
  expect(await page.getByTestId("total").textContent()).toBe("₹40,000");
  writeFileSync(`${OUT}/quotation-long.pdf`, await (await owner.request.get(`${page.url()}/pdf`)).body());
});

it("fits every screen, on a phone in English and on a desktop", async () => {
  const screens = { app: "/app", settings: "/app/settings", clients: "/app/clients", list: "/app/quotations", view: quotationUrl, edit: `${quotationUrl}/edit` };
  await page.goto("/app");
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "தமிழ்" }).waitFor();
  for (const [name, url] of Object.entries(screens)) {
    await page.goto(url);
    await shot(`en-${name}`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [name, url] of Object.entries(screens)) {
    await page.goto(url);
    await shot(`desktop-${name}`);
  }
  await page.setViewportSize(phone.viewport);
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await page.getByRole("button", { name: "English" }).waitFor();
});

it("logs out", async () => {
  await page.goto("/app/settings");
  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL("**/login");
  await page.goto("/app");
  expect(new URL(page.url()).pathname).toBe("/login");
  await shot("9-login");
  await page.goto("/signup");
  await shot("10-signup");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await shot("desktop-landing");
});

it("logged no browser errors along the way", () => {
  expect(problems).toEqual([]);
});
````

### tests/unit/data.test.ts

Added: lines 1-136.

````ts
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Db } from "@/db/types";
import { SAMPLE_RATES } from "@/lib/rates";
import type { QuotationInput } from "@/lib/validation";
import * as data from "@/server/data";

let db: Db;
let orgA: string;
let orgB: string;

const quote = (over: Partial<QuotationInput> = {}): QuotationInput => ({
  clientId: null,
  newClient: { name: "Client", phone: "9876543210", address: "" },
  estimateId: null,
  language: "ta",
  subject: "Work",
  notes: "",
  gstPercent: 18,
  items: [{ description: "Plastering", unit: "sqft", quantityMilli: 100_500, ratePaise: 45_00 }],
  ...over,
});

beforeAll(async () => {
  const real = drizzle(new PGlite(), { schema });
  await migrate(real, { migrationsFolder: "drizzle" });
  db = real as unknown as Db;
  const org = async (key: string) => {
    await db.insert(schema.user).values({ id: key, name: key, email: `${key}@example.test` });
    return (await data.createOrganisation(db, key, { name: key, phone: "9876543210", language: "ta" })).id;
  };
  orgA = await org("a");
  orgB = await org("b");
});

describe("organisations are kept apart", () => {
  it("hides every kind of record from another organisation", async () => {
    const estimate = await data.createEstimate(db, orgA, {
      areaPerFloor: 1000,
      floors: 1,
      quality: "standard",
    });
    const q = await data.createQuotation(db, orgA, quote({ estimateId: estimate.id }));

    expect(await data.getQuotation(db, orgA, q.id)).not.toBeNull();
    expect(await data.getQuotation(db, orgB, q.id)).toBeNull();
    expect(await data.getClient(db, orgB, q.clientId)).toBeNull();
    expect(await data.getEstimate(db, orgB, estimate.id)).toBeNull();
    expect(await data.listQuotations(db, orgB)).toEqual([]);
    expect(await data.listClients(db, orgB)).toEqual([]);
  });

  it("refuses every write to another organisation's record", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    const client = { name: "Changed", phone: "", address: "" };
    const attempts = [
      data.updateQuotation(db, orgB, q.id, quote({ subject: "Changed" })),
      data.setQuotationStatus(db, orgB, q.id, "accepted"),
      data.shareQuotation(db, orgB, q.id, "token-b", new Date(Date.now() + 1000)),
      data.updateClient(db, orgB, q.clientId, client),
      data.createQuotation(db, orgB, quote({ clientId: q.clientId, newClient: null })),
    ];
    for (const attempt of attempts) await expect(attempt).rejects.toThrow(data.NotFoundError);

    const after = await data.getQuotation(db, orgA, q.id);
    expect(after?.quotation).toMatchObject({ subject: "Work", status: "draft", shareToken: null });
    expect(after?.client.name).toBe("Client");
  });

  it("is also enforced by the database itself", async () => {
    const c = await data.createClient(db, orgA, { name: "A only", phone: "", address: "" });
    const row = {
      orgId: orgB,
      number: 999,
      clientId: c.id,
      language: "ta" as const,
      subject: "x",
      subtotalPaise: 0,
      gstPaise: 0,
      totalPaise: 0,
    };
    await expect(db.insert(schema.quotation).values(row)).rejects.toThrow();
    await db.insert(schema.quotation).values({ ...row, orgId: orgA }); // same row, right owner
  });
});

describe("quotations", () => {
  it("adds up items and GST", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    // 100.5 x 45 = 4,522.50. 18% = 814.05
    expect(q).toMatchObject({ subtotalPaise: 4522_50, gstPaise: 814_05, totalPaise: 5336_55 });
  });

  it("does not change when rates change later", async () => {
    const estimate = await data.createEstimate(db, orgA, {
      areaPerFloor: 1000,
      floors: 1,
      quality: "standard",
    });
    const q = await data.createQuotation(db, orgA, quote({ estimateId: estimate.id }));
    const before = await data.getQuotation(db, orgA, q.id);

    await data.saveRateCard(db, orgA, {
      ...SAMPLE_RATES,
      costPerSqft: { basic: 1, standard: 1, premium: 1 },
    });
    expect((await data.getRateCard(db, orgA)).values.costPerSqft.standard).toBe(1);
    expect(await data.getQuotation(db, orgA, q.id)).toEqual(before);
    expect(before?.quotation.rates).toEqual(SAMPLE_RATES);
    expect((await data.getEstimate(db, orgA, estimate.id))?.result).toEqual(estimate.result);
  });

  it("gives each organisation its own unbroken numbering, even when saved together", async () => {
    const saved = await Promise.all([1, 2, 3].map(() => data.createQuotation(db, orgB, quote())));
    expect(saved.map((q) => q.number).sort()).toEqual([1, 2, 3]);
  });

  it("locks accepted quotations", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    await data.setQuotationStatus(db, orgA, q.id, "accepted");
    await expect(data.updateQuotation(db, orgA, q.id, quote())).rejects.toThrow(data.LockedError);
  });

  it("shares by token until it expires", async () => {
    const q = await data.createQuotation(db, orgA, quote());
    const expires = new Date(Date.now() + 60_000);
    const token = await data.shareQuotation(db, orgA, q.id, "secret-token", expires);
    expect(await data.shareQuotation(db, orgA, q.id, "another", expires)).toBe(token);
    expect((await data.getSharedQuotation(db, token))?.quotation).toMatchObject({ id: q.id, status: "sent" });
    expect(await data.getSharedQuotation(db, "wrong")).toBeNull();
    expect(await data.getSharedQuotation(db, token, new Date(expires.getTime() + 1))).toBeNull();
  });
});
````

### tests/unit/estimate.test.ts

Added: lines 1-51.

````ts
import { describe, expect, it } from "vitest";
import { calculateEstimate } from "@/lib/estimate";
import { SAMPLE_RATES } from "@/lib/rates";

describe("quick estimate", () => {
  // Worked by hand: 1000 sq.ft, ground floor, standard quality, sample rates.
  it("matches the hand-worked 1000 sq.ft ground floor example", () => {
    const result = calculateEstimate(
      { areaPerFloor: 1000, floors: 1, quality: "standard" },
      SAMPLE_RATES,
    );
    // 1000 x 2,400 = 24,00,000. 8% of that is 1,92,000.
    expect(result.costPaise).toBe(24_00_000_00);
    expect(result.costLowPaise).toBe(22_08_000_00);
    expect(result.costHighPaise).toBe(25_92_000_00);
    const amounts = Object.fromEntries(
      result.materials.map((m) => [m.material, [m.quantity, m.amountPaise / 100]]),
    );
    expect(amounts).toEqual({
      cement: [400, 168_000], // 0.4 x 1000 bags at 420
      steel: [4000, 280_000], // 4 x 1000 kg at 70
      sand: [1800, 108_000], // 1.8 x 1000 cft at 60
      aggregate: [1350, 60_750], // 1.35 x 1000 cft at 45
      bricks: [8000, 80_000], // 8 x 1000 at 10
    });
    expect(result.materialsPaise).toBe(6_96_750_00);
  });

  it("multiplies by the number of floors", () => {
    const result = calculateEstimate(
      { areaPerFloor: 850, floors: 3, quality: "basic" },
      SAMPLE_RATES,
    );
    expect(result.totalArea).toBe(2550);
    expect(result.costPaise).toBe(51_00_000_00); // 2550 x 2,000
  });

  it("rounds part units up, without adding one for float noise", () => {
    const quantity = (area: number, perSqft: number) =>
      calculateEstimate(
        { areaPerFloor: area, floors: 1, quality: "basic" },
        {
          ...SAMPLE_RATES,
          materials: { ...SAMPLE_RATES.materials, cement: { perSqft, ratePaise: 100 } },
        },
      ).materials[0].quantity;
    expect(quantity(101, 0.4)).toBe(41); // 40.4 bags
    expect(110 * 1.1).toBeGreaterThan(121); // the float noise in question
    expect(quantity(110, 1.1)).toBe(121);
  });
});
````

### tests/unit/money.test.ts

Added: lines 1-46.

````ts
import { describe, expect, it } from "vitest";
import {
  formatRupees,
  largeRange,
  lineAmount,
  parseQuantityMilli,
  parseRupees,
  percentOf,
} from "@/lib/money";
import { toWhatsAppNumber, whatsAppUrl } from "@/lib/phone";

describe("money", () => {
  it("parses rupees into paise and rejects anything unclear", () => {
    expect(parseRupees("1,250.5")).toBe(125050);
    expect(parseRupees("₹ 420")).toBe(42000);
    for (const bad of ["", "-5", "1.234", "abc", "1e5", "."]) expect(parseRupees(bad)).toBeNull();
    expect(parseQuantityMilli("1.5")).toBe(1500);
  });

  it("multiplies without losing paise, even past 2^53", () => {
    expect(lineAmount(1500, 33_33)).toBe(50_00); // 1.5 x 33.33 = 49.995
    expect(lineAmount(999_999_000, 9_999_999_99)).toBe(999_998_999_000_001);
    expect(percentOf(100_05, 18)).toBe(18_01); // 18.009
  });

  it("formats in the Indian style", () => {
    expect(formatRupees(24_00_000_00)).toBe("₹24,00,000");
    expect(formatRupees(1050)).toBe("₹10.50");
    expect(largeRange(22_08_000_00, 25_92_000_00)).toEqual({ low: "22.1", high: "25.9", unit: "lakh" });
    expect(largeRange(95_00_000_00, 1_05_00_000_00)).toEqual({ low: "0.95", high: "1.05", unit: "crore" });
  });
});

describe("WhatsApp links", () => {
  it("adds the country code to Indian mobiles", () => {
    expect(toWhatsAppNumber("98765 43210")).toBe("919876543210");
    expect(toWhatsAppNumber("098765-43210")).toBe("919876543210");
    expect(toWhatsAppNumber("+91 98765 43210")).toBe("919876543210");
    expect(toWhatsAppNumber("12345")).toBeNull();
  });
  it("encodes the message", () => {
    expect(whatsAppUrl("a & b\nc", "9876543210")).toBe(
      "https://wa.me/919876543210?text=a%20%26%20b%0Ac",
    );
  });
});
````
