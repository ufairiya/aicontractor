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
