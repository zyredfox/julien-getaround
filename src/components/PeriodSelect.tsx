import { ChevronLeft, ChevronRight } from "lucide-react";
import { MonthPicker } from "@/components/MonthPicker";
import {
  dateToMonthInput,
  resolvePeriod,
  setRangeMonths,
  shiftPeriod,
  withPeriodMode,
  type PeriodMode,
  type PeriodSelection,
} from "@/lib/period";
import { cn } from "@/lib/cn";

const OPTIONS: { value: PeriodMode; label: string }[] = [
  { value: "month", label: "Mois" },
  { value: "range", label: "Plage" },
  { value: "semester", label: "6 mois" },
  { value: "year", label: "Année" },
  { value: "all", label: "Tout" },
];

type PeriodSelectProps = {
  value: PeriodSelection;
  onChange: (value: PeriodSelection) => void;
  /** Libellé explicite pour le mode « Tout » (ex. bornes des graphs). */
  allLabel?: string;
  dark?: boolean;
};

export function PeriodSelect({
  value,
  onChange,
  allLabel,
  dark = false,
}: PeriodSelectProps) {
  const range = resolvePeriod(value);
  const displayLabel =
    value.mode === "all" && allLabel ? allLabel : range.label;

  return (
    <div className="flex w-full flex-col items-stretch gap-2">
      <div
        className={cn(
          "flex w-full gap-0.5 overflow-x-auto rounded-xl p-1",
          dark
            ? "bg-white/15 ring-1 ring-white/30"
            : "bg-ink-100 ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-600",
        )}
        role="group"
        aria-label="Type de période"
      >
        {OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={cn(
              "min-h-11 min-w-[3.75rem] flex-1 rounded-lg px-1.5 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-2",
              value.mode === option.value
                ? dark
                  ? "bg-accent text-white shadow-soft"
                  : "bg-ink-900 text-white shadow-sm dark:bg-accent"
                : dark
                  ? "text-white/80 hover:text-white"
                  : "text-ink-800 hover:bg-white hover:text-ink-950 dark:text-ink-100 dark:hover:bg-ink-700",
            )}
            aria-pressed={value.mode === option.value}
            onClick={() => onChange(withPeriodMode(value, option.value))}
          >
            {option.label}
          </button>
        ))}
      </div>

      {value.mode === "range" ? (
        <div
          className={cn(
            "grid grid-cols-2 gap-2 rounded-xl p-2",
            dark
              ? "bg-white/10 ring-1 ring-white/25"
              : "bg-white ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-600",
          )}
        >
          <MonthPicker
            label="Du"
            dark={dark}
            value={dateToMonthInput(value.anchor)}
            onChange={(fromMonth) =>
              onChange(
                setRangeMonths(
                  fromMonth,
                  dateToMonthInput(value.rangeEnd ?? value.anchor),
                ),
              )
            }
          />
          <MonthPicker
            label="Au"
            dark={dark}
            value={dateToMonthInput(value.rangeEnd ?? value.anchor)}
            onChange={(toMonth) =>
              onChange(
                setRangeMonths(dateToMonthInput(value.anchor), toMonth),
              )
            }
          />
          <p
            className={cn(
              "col-span-2 text-center text-sm font-semibold capitalize",
              dark ? "text-white" : "text-ink-900 dark:text-ink-50",
            )}
            aria-live="polite"
          >
            {displayLabel}
          </p>
        </div>
      ) : value.mode === "all" ? (
        <div
          className={cn(
            "rounded-xl px-3 py-2.5 text-center",
            dark
              ? "bg-white/10 ring-1 ring-white/25"
              : "bg-white ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-600",
          )}
        >
          <p
            className={cn(
              "text-sm font-semibold capitalize",
              dark ? "text-white" : "text-ink-900 dark:text-ink-50",
            )}
            aria-live="polite"
          >
            {displayLabel}
          </p>
          <p
            className={cn(
              "mt-0.5 text-xs font-medium",
              dark ? "text-white/70" : "text-ink-600 dark:text-ink-300",
            )}
          >
            Période couverte par tes données
          </p>
        </div>
      ) : (
        <div
          className={cn(
            "inline-flex w-full items-center gap-1 rounded-xl p-1",
            dark
              ? "bg-white/10 ring-1 ring-white/25"
              : "bg-white ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-600",
          )}
        >
          <button
            type="button"
            className={cn(
              "grid size-11 place-items-center rounded-lg transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              dark
                ? "text-white hover:bg-white/15"
                : "text-ink-800 hover:bg-ink-50 dark:text-ink-100 dark:hover:bg-ink-800",
            )}
            aria-label="Période précédente"
            onClick={() => onChange(shiftPeriod(value, -1))}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <p
            className={cn(
              "min-w-[9.5rem] flex-1 text-center text-sm font-semibold capitalize",
              dark ? "text-white" : "text-ink-900 dark:text-ink-50",
            )}
            aria-live="polite"
          >
            {displayLabel}
          </p>
          <button
            type="button"
            className={cn(
              "grid size-11 place-items-center rounded-lg transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              dark
                ? "text-white hover:bg-white/15"
                : "text-ink-800 hover:bg-ink-50 dark:text-ink-100 dark:hover:bg-ink-800",
            )}
            aria-label="Période suivante"
            onClick={() => onChange(shiftPeriod(value, 1))}
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
