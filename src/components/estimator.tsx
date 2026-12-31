"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { calculateEstimate, estimateInputSchema, type EstimateInput } from "@/lib/estimate";
import { formatNumber, formatRupees, largeRange } from "@/lib/money";
import { whatsAppUrl } from "@/lib/phone";
import { QUALITIES, type RateCard } from "@/lib/rates";
import type { ErrorKey } from "@/i18n";
import { runAction } from "@/lib/run-action";
import { startQuotation } from "@/server/actions";
import { FormError } from "./form";
import { Tape } from "./tape";

function Choice<T extends string | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex rounded-md border border-line bg-white">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-12 flex-1 cursor-pointer items-center justify-center px-1 text-center leading-tight first:rounded-l-md last:rounded-r-md has-checked:bg-ink has-checked:font-semibold has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-tarp"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Estimator({
  rates,
  sample,
  signedIn,
}: {
  rates: RateCard;
  sample: boolean;
  signedIn: boolean;
}) {
  const t = useT();
  const areaId = useId();
  const [areaText, setAreaText] = useState("1000");
  const [input, setInput] = useState<EstimateInput>({
    areaPerFloor: 1000,
    floors: 1,
    quality: "standard",
  });
  const [error, setError] = useState<ErrorKey>();
  const [pending, startTransition] = useTransition();

  // While the typed area is out of range, the last good result stays on screen but cannot be used.
  const valid = estimateInputSchema.safeParse({
    ...input,
    areaPerFloor: /^\d+$/.test(areaText) ? Number(areaText) : NaN,
  }).success;
  const result = calculateEstimate(input, rates);
  const range = largeRange(result.costLowPaise, result.costHighPaise);
  const unit = range.unit === "none" ? "" : t.common[range.unit];

  const setArea = (text: string) => {
    setAreaText(text);
    const area = estimateInputSchema.shape.areaPerFloor.safeParse(Number(text));
    if (area.success) setInput((current) => ({ ...current, areaPerFloor: area.data }));
  };

  const message = t.estimate.message({
    area: formatNumber(result.totalArea),
    floors: t.estimate.floorNames[input.floors - 1],
    quality: t.estimate.qualities[input.quality],
    low: range.low,
    high: range.high,
    unit,
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
      <div className="space-y-5">
        <div>
          <div className="mb-3 flex items-end justify-between gap-4">
            <label htmlFor={areaId} className="font-medium">
              {t.estimate.area}
            </label>
            <span className="flex shrink-0 items-baseline gap-2 whitespace-nowrap">
              <input
                id={areaId}
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={areaText}
                onChange={(event) => setArea(event.target.value.replace(/\D/g, ""))}
                aria-invalid={!valid}
                aria-describedby={valid ? undefined : `${areaId}-error`}
                className="w-28 rounded-md border border-line bg-white px-2 py-1 text-right text-3xl font-bold"
              />
              {t.units.sqft}
            </span>
          </div>
          <Tape value={input.areaPerFloor} onChange={(area) => setArea(String(area))} />
          {!valid && (
            <p id={`${areaId}-error`} role="alert" className="mt-2 font-medium text-stop">
              {t.estimate.areaRange}
            </p>
          )}
        </div>
        <Choice
          legend={t.estimate.floors}
          options={t.estimate.floorNames.map((label, i) => ({ value: i + 1, label }))}
          value={input.floors}
          onChange={(floors) => setInput({ ...input, floors })}
        />
        <Choice
          legend={t.estimate.quality}
          options={QUALITIES.map((value) => ({ value, label: t.estimate.qualities[value] }))}
          value={input.quality}
          onChange={(quality) => setInput({ ...input, quality })}
        />
      </div>

      <div className="space-y-5">
        <div aria-live="polite">
          <h2 className="text-lg">{t.estimate.roughCost}</h2>
          <p className="text-4xl leading-tight font-bold sm:text-5xl" data-testid="cost">
            ₹{range.low} – {range.high} {unit}
          </p>
          <p className="text-muted">
            {t.estimate.perSqft(
              formatRupees(rates.costPerSqft[input.quality]),
              formatNumber(result.totalArea),
            )}
          </p>
        </div>

        {sample && (
          <p className="border-l-4 border-stop pl-3">
            {t.estimate.sampleRates}{" "}
            {signedIn && (
              <Link href="/app/settings" className="link">
                {t.estimate.setRates}
              </Link>
            )}
          </p>
        )}

        {signedIn ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              className="btn-main"
              disabled={!valid || pending}
              onClick={() =>
                startTransition(async () => setError((await runAction(() => startQuotation(input))).error))
              }
            >
              {t.estimate.makeQuotation}
            </button>
            <a
              className="btn-plain aria-disabled:pointer-events-none aria-disabled:opacity-60"
              aria-disabled={!valid}
              href={valid ? whatsAppUrl(message) : undefined}
              target="_blank"
              rel="noreferrer"
            >
              {t.estimate.sendWhatsApp}
            </a>
            <FormError error={error} />
          </div>
        ) : (
          <div className="space-y-3">
            <Link href="/signup" className="btn-main w-full">
              {t.landing.cta}
            </Link>
            <p>
              {t.landing.haveAccount}{" "}
              <Link href="/login" className="link">
                {t.common.signIn}
              </Link>
            </p>
          </div>
        )}

        <section>
          <h2 className="text-lg">{t.estimate.materialsTitle}</h2>
          <p className="text-muted">{t.estimate.materialsNote}</p>
          <table className="mt-2 w-full">
            <tbody>
              {result.materials.map((line) => (
                <tr key={line.material} className="border-b border-line">
                  <th scope="row" className="py-2 text-left font-medium">
                    {t.estimate.materials[line.material]}
                  </th>
                  <td className="py-2 text-right">
                    {formatNumber(line.quantity)} {t.units[line.unit]}
                  </td>
                  <td className="py-2 pl-3 text-right">{formatRupees(line.amountPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted">{t.estimate.disclaimer}</p>
        </section>
      </div>
    </div>
  );
}
