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
