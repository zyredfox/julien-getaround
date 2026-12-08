import {
  differenceInCalendarDays,
  eachDayOfInterval,
  format,
  parseISO,
} from "date-fns";
import { fr } from "date-fns/locale";

export type RentalTiming = "past" | "current" | "future";

export type RentalTimingMeta = {
  label: string;
  borderClass: string;
  badgeClass: string;
  amountClass: string;
};

export const RENTAL_TIMING_META: Record<RentalTiming, RentalTimingMeta> = {
  past: {
    label: "Passée",
    borderClass: "border-ink-400 dark:border-ink-500",
    badgeClass:
      "bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200",
    amountClass: "text-ink-700 dark:text-ink-200",
  },
  current: {
    label: "En cours",
    borderClass: "border-accent",
    badgeClass:
      "bg-accent/15 text-accent-dark dark:bg-accent/25 dark:text-accent-bright",
    amountClass: "text-accent-dark dark:text-accent-bright",
  },
  future: {
    label: "À venir",
    borderClass: "border-sky-500 dark:border-sky-400",
    badgeClass:
      "bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200",
    amountClass: "text-sky-800 dark:text-sky-300",
  },
};

/** Statut temporel d’une location vs aujourd’hui (jour calendaire). */
export function rentalTiming(
  startAt: string,
  endAt: string,
  now = new Date(),
): RentalTiming {
  const today = format(now, "yyyy-MM-dd");
  const start = startAt.slice(0, 10);
  const end = endAt.slice(0, 10);
  if (end < today) return "past";
  if (start > today) return "future";
  return "current";
}

/** Plage lisible : `09 sept 26 – 11 sept 26`. */
export function formatRentalRange(startAt: string, endAt: string): string {
  const start = parseISO(startAt.slice(0, 10));
  const end = parseISO(endAt.slice(0, 10));
  const fmt = (value: Date) =>
    format(value, "dd MMM yy", { locale: fr }).replace(/\./g, "");
  return `${fmt(start)} – ${fmt(end)}`;
}

/** Nombre de jours inclusifs d’une location (min. 1). */
export function rentalDayCount(startAt: string, endAt: string): number {
  const start = parseISO(startAt.slice(0, 10));
  const end = parseISO(endAt.slice(0, 10));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  return Math.max(differenceInCalendarDays(end, start) + 1, 1);
}

/** Revenu net moyen par jour de location. */
export function rentalDailyNet(
  startAt: string,
  endAt: string,
  netAmount: number,
): number {
  const days = rentalDayCount(startAt, endAt);
  const net = Number.isFinite(netAmount) ? netAmount : 0;
  return net / days;
}

function toDayKey(value: string | Date): string {
  if (value instanceof Date) return format(value, "yyyy-MM-dd");
  return value.slice(0, 10);
}

/** Jours calendaires inclusifs entre deux ISO `yyyy-MM-dd` (min. 1 si bornes valides). */
export function periodDayCount(
  from: string | null,
  to: string | null,
): number {
  if (!from || !to) return 0;
  const start = parseISO(from.slice(0, 10));
  const end = parseISO(to.slice(0, 10));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  if (end < start) return 0;
  return differenceInCalendarDays(end, start) + 1;
}

type OccupancyRental = {
  start_at: string;
  end_at: string;
  net_amount: number | string;
};

export type OccupancyStats = {
  rentedDays: number;
  periodDays: number;
  occupationRate: number;
  netPerRentedDay: number;
};

/**
 * Occupation sur une période : jours uniques couverts par au moins une loc,
 * bornés à [from, to]. Si from/to absents (« Tout »), bornes = min/max des résas.
 */
export function occupancyStats(
  rentals: OccupancyRental[],
  from: string | null,
  to: string | null,
): OccupancyStats {
  if (rentals.length === 0) {
    return {
      rentedDays: 0,
      periodDays: periodDayCount(from, to),
      occupationRate: 0,
      netPerRentedDay: 0,
    };
  }

  let rangeFrom = from;
  let rangeTo = to;
  if (!rangeFrom || !rangeTo) {
    const starts = rentals.map((r) => toDayKey(r.start_at)).sort();
    const ends = rentals.map((r) => toDayKey(r.end_at)).sort();
    rangeFrom = starts[0] ?? null;
    rangeTo = ends[ends.length - 1] ?? null;
  }

  const periodDays = periodDayCount(rangeFrom, rangeTo);
  if (!rangeFrom || !rangeTo || periodDays === 0) {
    return {
      rentedDays: 0,
      periodDays: 0,
      occupationRate: 0,
      netPerRentedDay: 0,
    };
  }

  const occupied = new Set<string>();
  let netRevenue = 0;

  for (const rental of rentals) {
    netRevenue += Number(rental.net_amount) || 0;
    const startKey = toDayKey(rental.start_at);
    const endKey = toDayKey(rental.end_at);
    const clippedStart = startKey < rangeFrom ? rangeFrom : startKey;
    const clippedEnd = endKey > rangeTo ? rangeTo : endKey;
    if (clippedEnd < clippedStart) continue;

    const days = eachDayOfInterval({
      start: parseISO(clippedStart),
      end: parseISO(clippedEnd),
    });
    for (const day of days) occupied.add(format(day, "yyyy-MM-dd"));
  }

  const rentedDays = occupied.size;
  return {
    rentedDays,
    periodDays,
    occupationRate: periodDays > 0 ? (rentedDays / periodDays) * 100 : 0,
    netPerRentedDay: rentedDays > 0 ? netRevenue / rentedDays : 0,
  };
}
