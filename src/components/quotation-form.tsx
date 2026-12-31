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
