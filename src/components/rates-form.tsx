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
