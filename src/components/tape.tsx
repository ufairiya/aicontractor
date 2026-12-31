"use client";

import { useEffect, useRef } from "react";
import { AREA_MAX, AREA_MIN } from "@/lib/estimate";
import { formatNumber } from "@/lib/money";

const STEP = 50;
const STEP_PX = 10;
/** 500, 1000, 1500 and so on. The long marks in globals.css line up with these. */
const LABELS = Array.from({ length: AREA_MAX / 500 }, (_, i) => (i + 1) * 500);

/**
 * A tape the user drags under a fixed marker. Touch and mouse only: the number box beside it
 * is the accessible control, so this is hidden from screen readers and the tab order.
 */
export function Tape({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  /** Last position set by code, so its scroll event is not mistaken for a drag. */
  const placed = useRef(-1);
  const drag = useRef<{ x: number; left: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const target = Math.round(((value - AREA_MIN) / STEP) * STEP_PX);
    if (Math.abs(el.scrollLeft - target) < STEP_PX) return;
    placed.current = target;
    el.scrollLeft = target;
  }, [value]);

  return (
    <div className="relative" aria-hidden="true">
      <div
        ref={box}
        tabIndex={-1}
        data-testid="tape"
        className="tape h-20 rounded-md select-none"
        onScroll={(event) => {
          const left = event.currentTarget.scrollLeft;
          if (Math.abs(left - placed.current) <= 1) return;
          placed.current = -1;
          const next = AREA_MIN + Math.round(left / STEP_PX) * STEP;
          if (next !== value) onChange(Math.min(next, AREA_MAX));
        }}
        onPointerDown={(event) => {
          if (event.pointerType !== "mouse") return; // touch scrolls by itself
          drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current) {
            event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
          }
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div className="flex h-full w-max px-[50%]">
          <div className="tape-marks" style={{ width: ((AREA_MAX - AREA_MIN) / STEP) * STEP_PX + 2 }}>
            {LABELS.map((label) => (
              <span
                key={label}
                className="absolute top-8 -translate-x-1/2 text-lg font-bold"
                style={{ left: ((label - AREA_MIN) / STEP) * STEP_PX }}
              >
                {formatNumber(label)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute -top-1 -bottom-1 left-1/2 w-1 -translate-x-1/2 rounded-full bg-stop" />
    </div>
  );
}
