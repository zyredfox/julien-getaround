import {
  addMonths,
  addYears,
  endOfMonth,
  endOfYear,
  format,
  formatISO,
  parseISO,
  startOfMonth,
  startOfYear,
} from "date-fns";
import { fr } from "date-fns/locale";

export type PeriodMode = "month" | "semester" | "year" | "all" | "range";

/** @deprecated Prefer PeriodMode — kept for gradual migration. */
export type PeriodKey = PeriodMode;

export type PeriodSelection = {
  mode: PeriodMode;
  /** Début de période (ISO `yyyy-MM-dd`, généralement le 1er du mois). */
  anchor: string;
  /** Fin de plage (mode `range`) — ISO `yyyy-MM-dd`, jour quelconque du mois de fin. */
  rangeEnd?: string;
};

export type DateRange = {
  from: string | null;
  to: string | null;
  label: string;
};

export function defaultPeriodSelection(
  mode: PeriodMode = "month",
  now = new Date(),
): PeriodSelection {
  const anchor = formatISO(startOfMonth(now), { representation: "date" });
  if (mode === "range") {
    return {
      mode,
      anchor,
      rangeEnd: formatISO(endOfMonth(addMonths(now, 2)), {
        representation: "date",
      }),
    };
  }
  return { mode, anchor };
}

/** `yyyy-MM` pour `<input type="month">`. */
export function dateToMonthInput(isoDate: string): string {
  return format(startOfMonth(parseISO(isoDate.slice(0, 10))), "yyyy-MM");
}

/** Convertit `yyyy-MM` (ou date ISO) en `yyyy-MM-01`. */
export function monthInputToDate(monthValue: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(monthValue)) {
    return formatISO(startOfMonth(parseISO(monthValue)), {
      representation: "date",
    });
  }
  return `${monthValue}-01`;
}

function monthEndFromInput(monthValue: string): string {
  return formatISO(endOfMonth(parseISO(monthInputToDate(monthValue))), {
    representation: "date",
  });
}

/** Libellé `nov. 2026 – févr. 2027` (mois calendaires). */
export function formatMonthRangeLabel(from: string, to: string): string {
  const start = startOfMonth(parseISO(from.slice(0, 10)));
  const end = startOfMonth(parseISO(to.slice(0, 10)));
  const sameMonth =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth();
  if (sameMonth) {
    return format(start, "MMMM yyyy", { locale: fr });
  }
  const left = format(start, "MMM yyyy", { locale: fr }).replace(/\./g, "");
  const right = format(end, "MMM yyyy", { locale: fr }).replace(/\./g, "");
  return `${left} – ${right}`;
}

function semesterStart(anchor: Date): Date {
  const year = anchor.getFullYear();
  return anchor.getMonth() < 6
    ? new Date(year, 0, 1)
    : new Date(year, 6, 1);
}

function normalizeAnchor(mode: PeriodMode, anchorDate: Date): Date {
  if (mode === "semester") return startOfMonth(semesterStart(anchorDate));
  if (mode === "year") return startOfYear(anchorDate);
  if (mode === "all") return startOfMonth(anchorDate);
  return startOfMonth(anchorDate);
}

export function withPeriodMode(
  selection: PeriodSelection,
  mode: PeriodMode,
): PeriodSelection {
  const baseMode = mode === "range" ? "month" : mode;
  const anchorDate = normalizeAnchor(baseMode, parseISO(selection.anchor));
  const anchor = formatISO(anchorDate, { representation: "date" });

  if (mode === "range") {
    const existingEnd = selection.rangeEnd
      ? endOfMonth(parseISO(selection.rangeEnd))
      : endOfMonth(addMonths(anchorDate, 2));
    const rangeEnd =
      existingEnd < anchorDate
        ? formatISO(endOfMonth(anchorDate), { representation: "date" })
        : formatISO(existingEnd, { representation: "date" });
    return { mode, anchor, rangeEnd };
  }

  return { mode, anchor };
}

export function shiftPeriod(
  selection: PeriodSelection,
  direction: -1 | 1,
): PeriodSelection {
  if (selection.mode === "all") return selection;

  if (selection.mode === "range") {
    const start = startOfMonth(parseISO(selection.anchor));
    const end = endOfMonth(
      parseISO(selection.rangeEnd ?? selection.anchor),
    );
    return {
      mode: "range",
      anchor: formatISO(addMonths(start, direction), {
        representation: "date",
      }),
      rangeEnd: formatISO(endOfMonth(addMonths(end, direction)), {
        representation: "date",
      }),
    };
  }

  const current = parseISO(selection.anchor);
  let next: Date;
  switch (selection.mode) {
    case "month":
      next = addMonths(current, direction);
      break;
    case "semester":
      next = addMonths(semesterStart(current), direction * 6);
      break;
    case "year":
      next = addYears(startOfYear(current), direction);
      break;
    default:
      next = current;
  }

  return {
    mode: selection.mode,
    anchor: formatISO(normalizeAnchor(selection.mode, next), {
      representation: "date",
    }),
  };
}

export function setRangeMonths(
  fromMonth: string,
  toMonth: string,
): PeriodSelection {
  let from = monthInputToDate(fromMonth);
  let to = monthEndFromInput(toMonth);
  if (to < from) {
    from = monthInputToDate(toMonth);
    to = monthEndFromInput(fromMonth);
  }
  return { mode: "range", anchor: from, rangeEnd: to };
}

export function resolvePeriod(
  selection: PeriodSelection | PeriodMode,
  now = new Date(),
): DateRange {
  const resolved: PeriodSelection =
    typeof selection === "string"
      ? defaultPeriodSelection(selection, now)
      : selection;

  const anchor = parseISO(resolved.anchor);

  if (resolved.mode === "all") {
    return { from: null, to: null, label: "Tout" };
  }

  if (resolved.mode === "range") {
    const start = startOfMonth(anchor);
    const end = endOfMonth(parseISO(resolved.rangeEnd ?? resolved.anchor));
    const fromDate = start <= end ? start : startOfMonth(end);
    const toDate = start <= end ? end : endOfMonth(start);
    const from = formatISO(fromDate, { representation: "date" });
    const to = formatISO(toDate, { representation: "date" });
    return {
      from,
      to,
      label: formatMonthRangeLabel(from, to),
    };
  }

  if (resolved.mode === "year") {
    return {
      from: formatISO(startOfYear(anchor), { representation: "date" }),
      to: formatISO(endOfYear(anchor), { representation: "date" }),
      label: String(anchor.getFullYear()),
    };
  }

  if (resolved.mode === "semester") {
    const start = semesterStart(anchor);
    const isH1 = start.getMonth() === 0;
    const end = isH1
      ? endOfMonth(new Date(start.getFullYear(), 5, 1))
      : endOfYear(start);
    return {
      from: formatISO(start, { representation: "date" }),
      to: formatISO(end, { representation: "date" }),
      label: isH1
        ? `Janv. – juin ${start.getFullYear()}`
        : `Juil. – déc. ${start.getFullYear()}`,
    };
  }

  return {
    from: formatISO(startOfMonth(anchor), { representation: "date" }),
    to: formatISO(endOfMonth(anchor), { representation: "date" }),
    label: format(anchor, "MMMM yyyy", { locale: fr }),
  };
}

function toDateKey(value: string): string {
  return value.slice(0, 10);
}

export function inRange(
  isoDate: string,
  from: string | null,
  to: string | null,
): boolean {
  const value = toDateKey(isoDate);
  if (from && value < toDateKey(from)) return false;
  if (to && value > toDateKey(to)) return false;
  return true;
}
