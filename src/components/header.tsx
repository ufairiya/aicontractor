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
