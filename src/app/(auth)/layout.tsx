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
