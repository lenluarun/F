import { useState } from "react";
export function Numeric({
  name,
  value,
  min,
  max,
  step = 0.01,
  edit,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  edit: (n: number) => void;
}) {
  const [draft, set] = useState<string | null>(null);
  return (
    <input
      type="number"
      className="numeric"
      aria-label={name + " value"}
      min={min}
      max={max}
      step={step}
      value={draft ?? +value.toFixed(4)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => set(e.target.value)}
      onBlur={(e) => {
        const n = e.target.valueAsNumber;
        if (draft !== null && Number.isFinite(n))
          edit(
            Math.min(
              max,
              Math.max(
                min,
                +(Math.round((n - min) / step) * step + min).toFixed(6),
              ),
            ),
          );
        set(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          set(null);
          const field = e.currentTarget;
          requestAnimationFrame(() => field.blur());
        }
      }}
    />
  );
}
