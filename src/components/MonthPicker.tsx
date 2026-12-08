import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { format, parseISO, startOfMonth } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { dateToMonthInput, monthInputToDate } from "@/lib/period";

const MONTHS = [
  "Janv.",
  "Févr.",
  "Mars",
  "Avr.",
  "Mai",
  "Juin",
  "Juil.",
  "Août",
  "Sept.",
  "Oct.",
  "Nov.",
  "Déc.",
] as const;

type MonthPickerProps = {
  id?: string;
  label: string;
  value: string;
  onChange: (monthValue: string) => void;
  dark?: boolean;
  className?: string;
};

type PanelCoords = {
  top: number;
  left: number;
  width: number;
};

function parseYearMonth(value: string): { year: number; month: number } {
  const iso = monthInputToDate(
    value || dateToMonthInput(new Date().toISOString()),
  );
  const date = startOfMonth(parseISO(iso));
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function MonthPicker({
  id,
  label,
  value,
  onChange,
  dark = false,
  className,
}: MonthPickerProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const panelId = `${fieldId}-panel`;
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PanelCoords | null>(null);
  const selected = parseYearMonth(value);
  const [viewYear, setViewYear] = useState(selected.year);

  useEffect(() => {
    if (open) setViewYear(selected.year);
  }, [open, selected.year]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }

    function updatePosition() {
      const button = buttonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, 288), window.innerWidth - 24);
      let left = rect.left;
      if (left + width > window.innerWidth - 12) {
        left = Math.max(12, window.innerWidth - width - 12);
      }
      const preferredTop = rect.bottom + 8;
      const estimatedHeight = 320;
      const top =
        preferredTop + estimatedHeight > window.innerHeight - 12
          ? Math.max(12, rect.top - estimatedHeight - 8)
          : preferredTop;
      setCoords({ top, left, width });
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      const panel = document.getElementById(panelId);
      if (panel?.contains(target)) return;
      setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, panelId]);

  const display = format(
    parseISO(
      monthInputToDate(value || dateToMonthInput(new Date().toISOString())),
    ),
    "MMMM yyyy",
    { locale: fr },
  );

  const now = new Date();
  const thisMonthValue = dateToMonthInput(now.toISOString());

  const panel =
    open && coords
      ? createPortal(
          <div
            id={panelId}
            role="dialog"
            aria-label={`Choisir un mois — ${label}`}
            className={cn(
              "fixed z-[100] rounded-2xl p-3 shadow-lift ring-1",
              dark
                ? "bg-ink-900 ring-white/25"
                : "bg-white ring-ink-200 dark:bg-ink-900 dark:ring-ink-600",
            )}
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <button
                type="button"
                className={cn(
                  "grid size-11 place-items-center rounded-xl transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  dark
                    ? "text-white hover:bg-white/10"
                    : "text-ink-800 hover:bg-ink-50 dark:text-ink-100 dark:hover:bg-ink-800",
                )}
                aria-label="Année précédente"
                onClick={() => setViewYear((year) => year - 1)}
              >
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <p
                className={cn(
                  "font-display text-lg text-ink-900 dark:text-ink-50",
                  dark && "text-white",
                )}
              >
                {viewYear}
              </p>
              <button
                type="button"
                className={cn(
                  "grid size-11 place-items-center rounded-xl transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  dark
                    ? "text-white hover:bg-white/10"
                    : "text-ink-800 hover:bg-ink-50 dark:text-ink-100 dark:hover:bg-ink-800",
                )}
                aria-label="Année suivante"
                onClick={() => setViewYear((year) => year + 1)}
              >
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </div>

            <div
              className="grid grid-cols-3 gap-1.5"
              role="listbox"
              aria-label="Mois"
            >
              {MONTHS.map((monthLabel, index) => {
                const monthValue = `${viewYear}-${String(index + 1).padStart(2, "0")}`;
                const isSelected =
                  selected.year === viewYear && selected.month === index;
                const isCurrent =
                  now.getFullYear() === viewYear && now.getMonth() === index;

                return (
                  <button
                    key={monthValue}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={cn(
                      "min-h-11 rounded-xl px-1 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                      isSelected
                        ? "bg-accent text-white"
                        : dark
                          ? "text-white/90 hover:bg-white/10"
                          : "text-ink-800 hover:bg-ink-50 dark:text-ink-100 dark:hover:bg-ink-800",
                      isCurrent &&
                        !isSelected &&
                        "ring-1 ring-inset ring-accent/50",
                    )}
                    onClick={() => {
                      onChange(monthValue);
                      setOpen(false);
                    }}
                  >
                    {monthLabel}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 border-t border-ink-100 pt-2 dark:border-ink-700">
              <button
                type="button"
                className={cn(
                  "inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  dark
                    ? "text-white/80 hover:bg-white/10 hover:text-white"
                    : "text-ink-600 hover:bg-ink-50 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800",
                )}
                onClick={() => setOpen(false)}
              >
                Fermer
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-semibold text-accent-dark transition hover:bg-accent/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:text-accent-bright"
                onClick={() => {
                  onChange(thisMonthValue);
                  setOpen(false);
                }}
              >
                Ce mois
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <p
        className={cn(
          "text-xs font-semibold",
          dark ? "text-white/80" : "text-ink-700 dark:text-ink-200",
        )}
      >
        <label htmlFor={fieldId}>{label}</label>
      </p>
      <button
        ref={buttonRef}
        id={fieldId}
        type="button"
        className={cn(
          "mt-1 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-semibold capitalize outline-none ring-accent transition focus-visible:ring-2",
          dark
            ? "border-white/20 bg-white/10 text-white hover:bg-white/15"
            : "border-ink-200 bg-ink-50 text-ink-900 hover:bg-white dark:border-ink-600 dark:bg-ink-950 dark:text-ink-50 dark:hover:bg-ink-900",
          open && "ring-2",
        )}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="truncate">{display}</span>
        <CalendarDays className="size-4 shrink-0 opacity-70" aria-hidden />
      </button>
      {panel}
    </div>
  );
}
