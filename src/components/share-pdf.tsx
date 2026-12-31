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
