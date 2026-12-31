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
