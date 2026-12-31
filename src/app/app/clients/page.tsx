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
