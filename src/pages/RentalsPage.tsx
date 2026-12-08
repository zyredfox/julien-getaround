import { useMemo, useState, type FormEvent } from "react";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  CalendarDays,
  ChevronDown,
  Check,
  List,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { RentalsCalendar } from "@/components/RentalsCalendar";
import { Seo } from "@/components/Seo";
import { useToast } from "@/components/ui/ToastProvider";
import { useRentals } from "@/hooks/useRentals";
import { useWorkspace } from "@/hooks/useWorkspace";
import {
  feesFromGrossNet,
  formatAmountInput,
  formatMoney,
  toNumber,
} from "@/lib/money";
import {
  formatRentalRange,
  RENTAL_TIMING_META,
  rentalDailyNet,
  rentalDayCount,
  rentalTiming,
} from "@/lib/rentalStats";
import { cn } from "@/lib/cn";
import type { Rental } from "@/integrations/supabase/types";

type LocationsView = "calendar" | "list";
type ListSortOrder = "desc" | "asc";
type ValidationFilter = "all" | "todo" | "validated";

const emptyForm = {
  start_at: "",
  end_at: "",
  gross_amount: "",
  platform_fees: "",
  net_amount: "",
  notes: "",
};

function withAutoFees(
  patch: Partial<typeof emptyForm>,
  current: typeof emptyForm,
): typeof emptyForm {
  const next = { ...current, ...patch };
  const fees = feesFromGrossNet(next.gross_amount, next.net_amount);
  next.platform_fees =
    next.gross_amount === "" && next.net_amount === ""
      ? ""
      : formatAmountInput(fees);
  return next;
}

const emptyFilters = {
  query: "",
  from: "",
  to: "",
  minNet: "",
  maxNet: "",
  validation: "all" as ValidationFilter,
};

export function RentalsPage() {
  const { vehicle } = useWorkspace();
  const toast = useToast();
  const {
    data,
    isLoading,
    createRental,
    updateRental,
    setRentalValidated,
    deleteRental,
  } = useRentals(vehicle?.id);
  const [view, setView] = useState<LocationsView>("calendar");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Rental | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [collapsedMonths, setCollapsedMonths] = useState<Set<string>>(
    () => new Set(),
  );
  const [listSortOrder, setListSortOrder] = useState<ListSortOrder>("desc");

  function toggleMonth(key: string) {
    setCollapsedMonths((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const filteredRentals = useMemo(() => {
    const query = filters.query.trim().toLowerCase();
    const minNet = filters.minNet ? toNumber(filters.minNet) : null;
    const maxNet = filters.maxNet ? toNumber(filters.maxNet) : null;

    return (data ?? []).filter((rental) => {
      const start = rental.start_at.slice(0, 10);
      const end = rental.end_at.slice(0, 10);
      const net = Number(rental.net_amount);
      const validated = Boolean(rental.is_validated);

      if (filters.validation === "todo" && validated) return false;
      if (filters.validation === "validated" && !validated) return false;
      if (filters.from && end < filters.from) return false;
      if (filters.to && start > filters.to) return false;
      if (minNet != null && net < minNet) return false;
      if (maxNet != null && net > maxNet) return false;

      if (!query) return true;

      const haystack = [
        start,
        end,
        formatRentalRange(rental.start_at, rental.end_at),
        format(parseISO(rental.start_at), "dd/MM/yyyy"),
        format(parseISO(rental.end_at), "dd/MM/yyyy"),
        String(rental.gross_amount),
        String(rental.net_amount),
        rental.notes ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [data, filters]);

  const rentalsByMonth = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; label: string; rentals: Rental[]; netTotal: number }
    >();

    for (const rental of filteredRentals) {
      const key = format(parseISO(rental.start_at), "yyyy-MM");
      const existing = groups.get(key);
      if (existing) {
        existing.rentals.push(rental);
        existing.netTotal += Number(rental.net_amount);
        continue;
      }
      groups.set(key, {
        key,
        label: format(parseISO(`${key}-01`), "MMMM yyyy", { locale: fr }),
        rentals: [rental],
        netTotal: Number(rental.net_amount),
      });
    }

    const monthDir = listSortOrder === "desc" ? -1 : 1;
    const dayDir = listSortOrder === "desc" ? -1 : 1;

    return [...groups.values()]
      .map((group) => ({
        ...group,
        rentals: [...group.rentals].sort((a, b) => {
          const byStart = a.start_at.localeCompare(b.start_at);
          if (byStart !== 0) return byStart * dayDir;
          return a.end_at.localeCompare(b.end_at) * dayDir;
        }),
      }))
      .sort((a, b) => a.key.localeCompare(b.key) * monthDir);
  }, [filteredRentals, listSortOrder]);

  const filtersActive =
    Boolean(filters.query.trim()) ||
    Boolean(filters.from) ||
    Boolean(filters.to) ||
    Boolean(filters.minNet) ||
    Boolean(filters.maxNet) ||
    filters.validation !== "all";

  const validationCounts = useMemo(() => {
    const rows = data ?? [];
    let todo = 0;
    let validated = 0;
    for (const rental of rows) {
      if (rental.is_validated) validated += 1;
      else todo += 1;
    }
    return { all: rows.length, todo, validated };
  }, [data]);

  const formDailyPreview = useMemo(() => {
    if (!form.start_at || !form.end_at || form.end_at < form.start_at) {
      return null;
    }
    if (form.net_amount === "") return null;
    const days = rentalDayCount(form.start_at, form.end_at);
    const daily = rentalDailyNet(
      form.start_at,
      form.end_at,
      toNumber(form.net_amount),
    );
    return { days, daily };
  }, [form.start_at, form.end_at, form.net_amount]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setError(null);
    setOpen(true);
  }

  function openCreateOnDay(isoDate: string) {
    setEditing(null);
    setForm({
      ...emptyForm,
      start_at: isoDate,
      end_at: isoDate,
    });
    setError(null);
    setOpen(true);
  }

  function openEdit(rental: Rental) {
    setEditing(rental);
    setForm({
      start_at: rental.start_at.slice(0, 10),
      end_at: rental.end_at.slice(0, 10),
      gross_amount: String(rental.gross_amount),
      platform_fees: String(rental.platform_fees),
      net_amount: String(rental.net_amount),
      notes: rental.notes ?? "",
    });
    setError(null);
    setOpen(true);
  }

  async function toggleValidated(rental: Rental) {
    const next = !rental.is_validated;
    try {
      await setRentalValidated.mutateAsync({
        id: rental.id,
        is_validated: next,
      });
      toast.success(next ? "Location validée." : "Validation retirée.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Mise à jour impossible",
      );
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!vehicle?.id) return;
    setError(null);

    if (form.end_at < form.start_at) {
      setError("La date de fin doit être après la date de début.");
      return;
    }

    const gross = toNumber(form.gross_amount);
    const net = toNumber(form.net_amount);
    const payload = {
      vehicle_id: vehicle.id,
      start_at: form.start_at,
      end_at: form.end_at,
      gross_amount: gross,
      platform_fees: feesFromGrossNet(gross, net),
      net_amount: net,
      notes: form.notes.trim() || null,
      is_validated: editing?.is_validated ?? false,
    };

    try {
      if (editing) {
        await updateRental.mutateAsync({ id: editing.id, ...payload });
        toast.success("Location mise à jour.");
      } else {
        await createRental.mutateAsync(payload);
        toast.success("Location enregistrée.");
      }
      setOpen(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Erreur d’enregistrement";
      setError(message);
      toast.error(message);
    }
  }

  return (
    <div className="space-y-4">
      <Seo title="Locations" />
      <div className="flex items-center justify-between gap-3">
        <h1 className="page-title font-display text-2xl text-ink-900 dark:text-ink-50">
          Locations
        </h1>
        <button type="button" onClick={openCreate} className="btn-primary">
          Ajouter
        </button>
      </div>

      <div
        className="flex gap-1 rounded-2xl bg-white/90 p-1 shadow-soft ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-600"
        role="tablist"
        aria-label="Mode d’affichage"
      >
        <button
          type="button"
          role="tab"
          aria-selected={view === "calendar"}
          className={cn(
            "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            view === "calendar"
              ? "bg-ink-900 text-white dark:bg-accent"
              : "text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-800",
          )}
          onClick={() => setView("calendar")}
        >
          <CalendarDays className="size-4 shrink-0" aria-hidden />
          Calendrier
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "list"}
          className={cn(
            "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            view === "list"
              ? "bg-ink-900 text-white dark:bg-accent"
              : "text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-800",
          )}
          onClick={() => setView("list")}
        >
          <List className="size-4 shrink-0" aria-hidden />
          Liste
        </button>
      </div>

      {view === "list" ? (
        <section
          className="panel filter-panel rounded-2xl bg-white p-3 shadow-soft ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-600"
          aria-label="Filtres locations"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-700 dark:text-ink-200"
              aria-hidden
            />
            <input
              type="search"
              value={filters.query}
              onChange={(e) =>
                setFilters((current) => ({ ...current, query: e.target.value }))
              }
              placeholder="Rechercher (dates, notes, montant…)"
              className="filter-input w-full min-h-11 rounded-xl border border-ink-200 bg-ink-50 py-2 pl-10 pr-3 text-sm text-ink-900 outline-none ring-accent focus:ring-2 dark:border-ink-600 dark:bg-ink-950 dark:text-ink-50"
            />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="filter-label block text-xs font-semibold text-ink-800 dark:text-ink-100">
              Du
              <input
                type="date"
                value={filters.from}
                onChange={(e) =>
                  setFilters((current) => ({ ...current, from: e.target.value }))
                }
                className="filter-input mt-1 w-full min-h-11 rounded-xl border border-ink-200 bg-ink-50 px-2 text-sm text-ink-900 outline-none ring-accent focus:ring-2 dark:border-ink-600 dark:bg-ink-950 dark:text-ink-50"
              />
            </label>
            <label className="filter-label block text-xs font-semibold text-ink-800 dark:text-ink-100">
              Au
              <input
                type="date"
                value={filters.to}
                onChange={(e) =>
                  setFilters((current) => ({ ...current, to: e.target.value }))
                }
                className="filter-input mt-1 w-full min-h-11 rounded-xl border border-ink-200 bg-ink-50 px-2 text-sm text-ink-900 outline-none ring-accent focus:ring-2 dark:border-ink-600 dark:bg-ink-950 dark:text-ink-50"
              />
            </label>
            <label className="filter-label block text-xs font-semibold text-ink-800 dark:text-ink-100">
              Net min €
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={filters.minNet}
                onChange={(e) =>
                  setFilters((current) => ({
                    ...current,
                    minNet: e.target.value,
                  }))
                }
                className="filter-input mt-1 w-full min-h-11 rounded-xl border border-ink-200 bg-ink-50 px-2 text-sm text-ink-900 outline-none ring-accent focus:ring-2 dark:border-ink-600 dark:bg-ink-950 dark:text-ink-50"
              />
            </label>
            <label className="filter-label block text-xs font-semibold text-ink-800 dark:text-ink-100">
              Net max €
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={filters.maxNet}
                onChange={(e) =>
                  setFilters((current) => ({
                    ...current,
                    maxNet: e.target.value,
                  }))
                }
                className="filter-input mt-1 w-full min-h-11 rounded-xl border border-ink-200 bg-ink-50 px-2 text-sm text-ink-900 outline-none ring-accent focus:ring-2 dark:border-ink-600 dark:bg-ink-950 dark:text-ink-50"
              />
            </label>
          </div>
          <div
            className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-ink-600 dark:text-ink-300"
            aria-label="Légende des statuts"
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full bg-ink-400 dark:bg-ink-500"
                aria-hidden
              />
              Passée
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-accent" aria-hidden />
              En cours
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full bg-sky-500 dark:bg-sky-400"
                aria-hidden
              />
              À venir
            </span>
          </div>
          <div
            className="mt-2 flex gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-950"
            role="group"
            aria-label="Filtrer par validation"
          >
            {(
              [
                { value: "all", label: `Toutes (${validationCounts.all})` },
                { value: "todo", label: `À vérifier (${validationCounts.todo})` },
                {
                  value: "validated",
                  label: `Validées (${validationCounts.validated})`,
                },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                className={cn(
                  "min-h-11 flex-1 rounded-lg px-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-sm",
                  filters.validation === option.value
                    ? "bg-ink-900 text-white dark:bg-accent"
                    : "text-ink-700 hover:bg-white dark:text-ink-200 dark:hover:bg-ink-800",
                )}
                aria-pressed={filters.validation === option.value}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    validation: option.value,
                  }))
                }
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-700 dark:text-ink-200">
              {filteredRentals.length} / {(data ?? []).length} location
              {(data ?? []).length > 1 ? "s" : ""}
            </p>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:text-ink-100 dark:hover:bg-ink-700"
                aria-pressed={listSortOrder === "asc"}
                aria-label={
                  listSortOrder === "desc"
                    ? "Ordre décroissant, passer en croissant"
                    : "Ordre croissant, passer en décroissant"
                }
                onClick={() =>
                  setListSortOrder((current) =>
                    current === "desc" ? "asc" : "desc",
                  )
                }
              >
                {listSortOrder === "desc" ? (
                  <ArrowDownWideNarrow className="size-4" aria-hidden />
                ) : (
                  <ArrowUpWideNarrow className="size-4" aria-hidden />
                )}
                {listSortOrder === "desc" ? "Plus récent" : "Plus ancien"}
              </button>
              {filtersActive ? (
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-ink-800 hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-900 dark:text-ink-100 dark:hover:bg-ink-700"
                  onClick={() => setFilters(emptyFilters)}
                >
                  <X className="size-4" aria-hidden />
                  Effacer
                </button>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {isLoading ? (
        <p className="text-sm text-ink-500 dark:text-ink-300">Chargement…</p>
      ) : null}

      {view === "calendar" ? (
        <RentalsCalendar
          rentals={data ?? []}
          onSelectRental={openEdit}
          onCreateOnDay={openCreateOnDay}
          onToggleValidated={(rental) => void toggleValidated(rental)}
          validating={setRentalValidated.isPending}
        />
      ) : (
        <>
          <div className="space-y-4">
            {rentalsByMonth.map((group) => {
              const expanded = !collapsedMonths.has(group.key);
              const panelId = `rentals-month-${group.key}`;
              return (
              <section key={group.key} className="space-y-2">
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-1.5 py-1 text-left transition hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:hover:bg-ink-800/80"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => toggleMonth(group.key)}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <ChevronDown
                      className={cn(
                        "size-4 shrink-0 text-ink-600 transition-transform dark:text-ink-300",
                        !expanded && "-rotate-90",
                      )}
                      aria-hidden
                    />
                    <span className="truncate font-display text-lg capitalize text-ink-900 dark:text-ink-50">
                      {group.label}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-ink-600 dark:text-ink-300">
                    {group.rentals.length} loc
                    {group.rentals.length > 1 ? "s" : ""} ·{" "}
                    {formatMoney(group.netTotal)}
                  </span>
                </button>
                {expanded ? (
                <ul id={panelId} className="space-y-2">
                  {group.rentals.map((rental) => {
                    const days = rentalDayCount(
                      rental.start_at,
                      rental.end_at,
                    );
                    const daily = rentalDailyNet(
                      rental.start_at,
                      rental.end_at,
                      Number(rental.net_amount),
                    );
                    const timing = rentalTiming(
                      rental.start_at,
                      rental.end_at,
                    );
                    const timingMeta = RENTAL_TIMING_META[timing];
                    const validated = Boolean(rental.is_validated);
                    return (
                      <li
                        key={rental.id}
                        className={cn(
                          "list-row rounded-xl border-l-4 bg-white/95 px-3 py-2.5 shadow-soft ring-1 ring-ink-100/80 dark:bg-ink-900/85 dark:ring-ink-700",
                          timingMeta.borderClass,
                          timing === "past" && !validated && "opacity-80",
                          validated && "opacity-75",
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex w-[4.5rem] shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 text-center text-xs font-semibold leading-tight",
                              timingMeta.badgeClass,
                            )}
                          >
                            {timingMeta.label}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink-900 dark:text-ink-50">
                              {formatRentalRange(
                                rental.start_at,
                                rental.end_at,
                              )}
                              <span className="font-normal text-ink-500 dark:text-ink-300">
                                {" "}
                                · {days} j
                              </span>
                              {validated ? (
                                <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-accent-dark dark:text-accent-bright">
                                  <Check className="size-3.5" aria-hidden />
                                  OK
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-ink-500 dark:text-ink-300">
                              {formatMoney(daily)}/j · Brut{" "}
                              {formatMoney(Number(rental.gross_amount))} ·
                              Frais{" "}
                              {formatMoney(Number(rental.platform_fees))}
                              {rental.notes ? ` · ${rental.notes}` : ""}
                            </p>
                          </div>
                          <div className="w-[5.75rem] shrink-0 text-right tabular-nums">
                            <p
                              className={cn(
                                "font-display text-lg leading-none",
                                timingMeta.amountClass,
                              )}
                            >
                              {formatMoney(Number(rental.net_amount))}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-ink-500 dark:text-ink-300">
                              {formatMoney(daily)}/j
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-0.5">
                            <button
                              type="button"
                              className={cn(
                                "grid size-11 place-items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                                validated
                                  ? "bg-accent/15 text-accent-dark dark:bg-accent/25 dark:text-accent-bright"
                                  : "text-ink-800 hover:bg-ink-50 dark:text-ink-100 dark:hover:bg-white/10",
                              )}
                              aria-pressed={validated}
                              aria-label={
                                validated
                                  ? "Retirer la validation"
                                  : "Valider la location"
                              }
                              title={
                                validated
                                  ? "Validée — cliquer pour annuler"
                                  : "Marquer comme validée"
                              }
                              disabled={setRentalValidated.isPending}
                              onClick={() => void toggleValidated(rental)}
                            >
                              <Check className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="grid size-11 place-items-center rounded-lg text-ink-800 hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-900 dark:text-ink-100 dark:hover:bg-white/10"
                              aria-label="Modifier la location"
                              onClick={() => openEdit(rental)}
                            >
                              <Pencil className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="grid size-11 place-items-center rounded-lg text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 dark:text-red-300 dark:hover:bg-red-950/50"
                              aria-label="Supprimer la location"
                              onClick={() => {
                                if (!confirm("Supprimer cette location ?"))
                                  return;
                                void deleteRental
                                  .mutateAsync(rental.id)
                                  .then(() =>
                                    toast.success("Location supprimée."),
                                  )
                                  .catch((err: unknown) =>
                                    toast.error(
                                      err instanceof Error
                                        ? err.message
                                        : "Suppression impossible",
                                    ),
                                  );
                              }}
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                ) : null}
              </section>
              );
            })}
          </div>

          {!isLoading && (data?.length ?? 0) === 0 ? (
            <p className="text-sm text-ink-500 dark:text-ink-300">
              Aucune location. Ajoute ta première entrée.
            </p>
          ) : null}

          {!isLoading &&
          (data?.length ?? 0) > 0 &&
          filteredRentals.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-ink-300">
              Aucune location ne correspond aux filtres.
            </p>
          ) : null}
        </>
      )}

      {open ? (
        <div className="fixed inset-0 z-30 grid place-items-end bg-ink-950/40 p-4 sm:place-items-center">
          <form
            onSubmit={onSubmit}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-soft dark:bg-ink-900 dark:text-ink-50"
            aria-label={editing ? "Modifier location" : "Nouvelle location"}
          >
            <h2 className="font-display text-xl">
              {editing ? "Modifier" : "Nouvelle location"}
            </h2>
            <div className="mt-4 grid gap-3">
              <Field
                id="start_at"
                label="Date de début"
                type="date"
                value={form.start_at}
                onChange={(value) => setForm((f) => ({ ...f, start_at: value }))}
                required
              />
              <Field
                id="end_at"
                label="Date de fin"
                type="date"
                value={form.end_at}
                onChange={(value) => setForm((f) => ({ ...f, end_at: value }))}
                required
              />
              <Field
                id="gross_amount"
                label="Prix brut (€)"
                type="number"
                inputMode="decimal"
                value={form.gross_amount}
                onChange={(value) =>
                  setForm((f) => withAutoFees({ gross_amount: value }, f))
                }
                required
                hint="Sur Getaround : prix de la location (ex. 91 €). Base micro / impôts."
              />
              <Field
                id="net_amount"
                label="Vos revenus (€)"
                type="number"
                inputMode="decimal"
                value={form.net_amount}
                onChange={(value) =>
                  setForm((f) => withAutoFees({ net_amount: value }, f))
                }
                required
                hint="Sur Getaround : « Vos revenus » (ex. 76,61 €). Cash réellement perçu."
              />
              <Field
                id="platform_fees"
                label="Frais / écart (€)"
                type="number"
                inputMode="decimal"
                value={form.platform_fees}
                onChange={() => undefined}
                readOnly
                hint="Calculé auto : brut − revenus (commission + carburant, etc.)."
              />
              {formDailyPreview ? (
                <p className="rounded-xl bg-ink-50 px-3 py-2.5 text-sm text-ink-700 dark:bg-ink-950/50 dark:text-ink-200">
                  <span className="font-semibold text-ink-900 dark:text-ink-50">
                    {formatMoney(formDailyPreview.daily)}/j
                  </span>
                  {" · "}
                  net sur {formDailyPreview.days} jour
                  {formDailyPreview.days > 1 ? "s" : ""}
                </p>
              ) : null}
              <Field
                id="notes"
                label="Notes"
                value={form.notes}
                onChange={(value) => setForm((f) => ({ ...f, notes: value }))}
              />
            </div>
            {error ? (
              <p className="mt-3 text-sm text-red-700" role="alert">
                {error}
              </p>
            ) : null}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="btn-secondary flex-1"
                onClick={() => setOpen(false)}
              >
                Annuler
              </button>
              <button type="submit" className="btn-primary flex-1">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = "text",
  required,
  inputMode,
  hint,
  readOnly,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  inputMode?: "decimal";
  hint?: string;
  readOnly?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-ink-800 dark:text-ink-200">
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        required={required}
        readOnly={readOnly}
        tabIndex={readOnly ? -1 : undefined}
        step={type === "number" ? "0.01" : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={
          readOnly
            ? "mt-1 w-full min-h-11 rounded-xl border border-ink-100 bg-ink-100/80 px-3 text-ink-800 outline-none dark:border-ink-700 dark:bg-ink-950 dark:text-ink-200"
            : "mt-1 w-full min-h-11 rounded-xl border border-ink-100 bg-ink-50 px-3 outline-none ring-accent focus:ring-2 dark:border-ink-700 dark:bg-ink-950 dark:text-ink-50"
        }
      />
      {hint ? (
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-300">{hint}</p>
      ) : null}
    </div>
  );
}
