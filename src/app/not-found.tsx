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
