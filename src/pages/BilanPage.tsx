import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Banknote,
  CalendarDays,
  ChevronDown,
  Landmark,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { BilanCharts } from "@/components/charts/BilanCharts";
import { KpiCard } from "@/components/KpiCard";
import { PeriodSelect } from "@/components/PeriodSelect";
import { Seo } from "@/components/Seo";
import { useBilan } from "@/hooks/useBilan";
import { useExpenses } from "@/hooks/useExpenses";
import { useRentals } from "@/hooks/useRentals";
import { useWorkspace } from "@/hooks/useWorkspace";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { defaultPeriodSelection, type PeriodSelection } from "@/lib/period";

export function BilanPage() {
  const [period, setPeriod] = useState<PeriodSelection>(() =>
    defaultPeriodSelection("month"),
  );
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { vehicle, taxSettings } = useWorkspace();
  const { data: rentals } = useRentals(vehicle?.id);
  const { data: expenses } = useExpenses(vehicle?.id);
  const bilan = useBilan(rentals, expenses, taxSettings, period, vehicle);
  const isEmpty =
    bilan.rentalCount === 0 &&
    bilan.totalExpenses === 0 &&
    bilan.amortization === 0;

  return (
    <div className="space-y-4">
      <Seo title="Bilan" />

      <section className="panel anim-fade-up relative rounded-3xl bg-white p-5 shadow-soft ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-600">
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
          aria-hidden
        >
          <div className="absolute -right-8 -top-10 size-40 rounded-full bg-accent/15 blur-2xl dark:bg-accent/25" />
          <div className="absolute -bottom-12 right-10 size-32 rounded-full bg-signal/15 blur-2xl dark:bg-signal/20" />
        </div>

        <div className="relative z-20 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-dark dark:text-accent-bright">
              Tableau de bord
            </p>
            <h1 className="page-title mt-1 font-display text-3xl tracking-tight text-ink-900 dark:text-ink-50">
              Bilan
            </h1>
            <p className="mt-1 capitalize text-ink-600 dark:text-ink-300">
              {bilan.period.label}
            </p>
          </div>
          <PeriodSelect
            value={period}
            onChange={setPeriod}
            allLabel={
              period.mode === "all" ? bilan.period.label : undefined
            }
          />
        </div>

        <div className="relative z-10 mt-5 rounded-2xl bg-ink-50 p-4 dark:bg-ink-950/50">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-600 dark:text-ink-300">
                Rentabilité réelle
              </p>
              <p className="mt-1 text-sm font-medium text-ink-700 dark:text-ink-200">
                Revenus − dépenses − amort − impôts
              </p>
            </div>
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                bilan.realNet >= 0
                  ? "bg-accent text-white"
                  : "bg-signal text-white",
              )}
            >
              <Wallet className="size-4" aria-hidden />
            </span>
          </div>
          <p
            className={cn(
              "mt-3 font-display text-4xl tracking-tight sm:text-5xl",
              bilan.realNet >= 0
                ? "text-accent-dark dark:text-accent-bright"
                : "text-warn",
            )}
          >
            {formatMoney(bilan.realNet)}
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-xl bg-white/80 p-2.5 dark:bg-white/10">
              <dt className="text-ink-600 dark:text-ink-300">Cash net</dt>
              <dd className="mt-0.5 font-semibold text-ink-900 dark:text-white">
                {formatMoney(bilan.cashNet)}
              </dd>
            </div>
            <div className="rounded-xl bg-white/80 p-2.5 dark:bg-white/10">
              <dt className="text-ink-600 dark:text-ink-300">Amort.</dt>
              <dd className="mt-0.5 font-semibold text-ink-900 dark:text-white">
                −{formatMoney(bilan.amortization)}
              </dd>
            </div>
            <div className="rounded-xl bg-white/80 p-2.5 dark:bg-white/10">
              <dt className="text-ink-600 dark:text-ink-300">Impôts</dt>
              <dd className="mt-0.5 font-semibold text-ink-900 dark:text-white">
                {bilan.tax
                  ? `−${formatMoney(bilan.tax.estimatedTax)}`
                  : "—"}
              </dd>
            </div>
            <div className="rounded-xl bg-white/80 p-2.5 dark:bg-white/10">
              <dt className="text-ink-600 dark:text-ink-300">Net éco</dt>
              <dd className="mt-0.5 font-semibold text-ink-900 dark:text-white">
                {formatMoney(bilan.economicNet)}
              </dd>
            </div>
          </dl>
          {!bilan.tax ? (
            <p className="mt-2 text-xs text-ink-600 dark:text-ink-300">
              Impôts non configurés — la rentabilité réelle ignore encore
              l’impôt.{" "}
              <Link
                to="/getaround/impots"
                className="font-semibold text-accent-dark underline dark:text-accent-bright"
              >
                Paramétrer
              </Link>
            </p>
          ) : !bilan.hasAmortConfig ? (
            <p className="mt-2 text-xs text-ink-600 dark:text-ink-300">
              Amortissement non configuré — l’usure du véhicule n’est pas
              déduite.
            </p>
          ) : null}
        </div>
      </section>

      <section className="space-y-2" aria-labelledby="bilan-operation">
        <h2
          id="bilan-operation"
          className="px-0.5 text-sm font-semibold text-ink-800 dark:text-ink-100"
        >
          Opération Getaround
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <KpiCard
            className="anim-fade-up anim-delay-1"
            label="Revenus nets"
            value={formatMoney(bilan.netRevenue)}
            hint={
              bilan.rentalCount > 0
                ? `${bilan.rentalCount} location${bilan.rentalCount > 1 ? "s" : ""}`
                : "Aucune location"
            }
            icon={TrendingUp}
            tone="positive"
          />
          <KpiCard
            className="anim-fade-up anim-delay-2"
            label="Dépenses cash"
            value={formatMoney(bilan.totalExpenses)}
            hint="abos projetés sur la période"
            icon={TrendingDown}
            tone="negative"
          />
          <KpiCard
            className="anim-fade-up anim-delay-3"
            label="Occupation"
            value={
              bilan.periodDays > 0
                ? `${Math.round(bilan.occupationRate * 10) / 10} %`
                : "—"
            }
            hint={
              bilan.periodDays > 0
                ? `${bilan.rentedDays} j loués / ${bilan.periodDays} j`
                : "Choisis une période"
            }
            icon={CalendarDays}
            tone="accent"
          />
          <KpiCard
            className="anim-fade-up anim-delay-4"
            label="€ net / jour"
            value={
              bilan.rentedDays > 0
                ? formatMoney(bilan.netPerRentedDay)
                : "—"
            }
            hint={
              bilan.rentedDays > 0
                ? "revenus nets / jours loués"
                : "Aucune journée louée"
            }
            icon={Banknote}
            tone="positive"
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-ink-200 dark:bg-ink-900 dark:ring-ink-600">
        <button
          type="button"
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-ink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:hover:bg-ink-800/80"
          aria-expanded={detailsOpen}
          aria-controls="bilan-details-panel"
          onClick={() => setDetailsOpen((open) => !open)}
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-900 dark:text-ink-50">
              Fiscal & amortissement
            </p>
            <p className="mt-0.5 truncate text-xs text-ink-600 dark:text-ink-300">
              Réel {formatMoney(bilan.realNet)}
              {bilan.tax
                ? ` · Après impôts ${formatMoney(bilan.tax.netAfterTax)}`
                : " · Impôts non config."}
              {bilan.hasAmortConfig
                ? ` · Net éco ${formatMoney(bilan.economicNet)}`
                : ""}
            </p>
          </div>
          <ChevronDown
            className={cn(
              "size-5 shrink-0 text-ink-600 transition-transform dark:text-ink-300",
              detailsOpen && "rotate-180",
            )}
            aria-hidden
          />
        </button>

        {detailsOpen ? (
          <div
            id="bilan-details-panel"
            className="space-y-3 border-t border-ink-100 px-4 py-4 dark:border-ink-700"
          >
            {bilan.tax ? (
              <div className="rounded-2xl bg-accent-soft/70 p-4 ring-1 ring-accent/30 dark:bg-ink-950/40 dark:ring-accent/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-accent-dark dark:text-accent-soft">
                      Après impôts (super net)
                    </p>
                    <p
                      className={cn(
                        "mt-1 font-display text-3xl tracking-tight",
                        bilan.tax.netAfterTax >= 0
                          ? "text-accent-dark dark:text-accent-bright"
                          : "text-warn dark:text-signal-soft",
                      )}
                    >
                      {formatMoney(bilan.tax.netAfterTax)}
                    </p>
                    <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
                      Cash net {formatMoney(bilan.cashNet)} − impôts{" "}
                      {formatMoney(bilan.tax.estimatedTax)}
                    </p>
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-xl bg-white/80 p-2.5 ring-1 ring-ink-100 dark:bg-white/10 dark:ring-0">
                        <dt className="text-ink-600 dark:text-ink-300">IR</dt>
                        <dd className="mt-0.5 font-semibold text-ink-900 dark:text-white">
                          {formatMoney(bilan.tax.incomeTax)}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/80 p-2.5 ring-1 ring-ink-100 dark:bg-white/10 dark:ring-0">
                        <dt className="text-ink-600 dark:text-ink-300">PS</dt>
                        <dd className="mt-0.5 font-semibold text-ink-900 dark:text-white">
                          {formatMoney(bilan.tax.socialContributions)}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/80 p-2.5 ring-1 ring-ink-100 dark:bg-white/10 dark:ring-0">
                        <dt className="text-ink-600 dark:text-ink-300">
                          Total impôts
                        </dt>
                        <dd className="mt-0.5 font-semibold text-ink-900 dark:text-white">
                          {formatMoney(bilan.tax.estimatedTax)}
                        </dd>
                      </div>
                    </dl>
                    {taxSettings?.mode === "micro_bic_like" ? (
                      <p className="mt-3 text-xs leading-relaxed text-ink-600 dark:text-ink-300">
                        Impôts calculés sur le CA micro (
                        {formatMoney(bilan.tax.ca)} −{" "}
                        {taxSettings.micro_allowance_percent}% ={" "}
                        {formatMoney(bilan.tax.taxableBase)} ×{" "}
                        {taxSettings.flat_rate_percent}% +{" "}
                        {taxSettings.social_rate_percent ?? 17.2}%), pas sur le
                        cash.
                      </p>
                    ) : null}
                  </div>
                  <Link
                    to="/getaround/impots"
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border-2 border-ink-800 bg-white px-3 py-2 text-sm font-semibold text-ink-900 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-900 dark:border-white/80 dark:outline-white"
                  >
                    Paramètres
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
                <p className="mt-3 text-xs text-ink-600 dark:text-ink-300">
                  Estimation indicative — ne remplace pas un expert-comptable /
                  impots.gouv.
                </p>
              </div>
            ) : (
              <KpiCard
                label="Après impôts"
                value="—"
                hint="Configure les paramètres fiscaux"
                icon={PiggyBank}
                tone="default"
              />
            )}

            {bilan.hasAmortConfig ? (
              <div className="grid grid-cols-2 gap-3">
                <KpiCard
                  label="Amortissement"
                  value={formatMoney(bilan.amortization)}
                  hint={
                    bilan.monthlyAmort != null
                      ? `${formatMoney(bilan.monthlyAmort)} / mois`
                      : "Usure du véhicule"
                  }
                  icon={Landmark}
                  tone="signal"
                />
                <KpiCard
                  label="Net économique"
                  value={formatMoney(bilan.economicNet)}
                  hint="cash − amortissement (hors impôts)"
                  icon={TrendingDown}
                  tone={bilan.economicNet >= 0 ? "positive" : "negative"}
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-ink-300 bg-ink-50/70 p-4 text-sm text-ink-700 dark:border-ink-600 dark:bg-ink-950/40 dark:text-ink-200">
                Amortissement non configuré. Renseigne le{" "}
                <Link
                  to={
                    vehicle
                      ? `/getaround/vehicules/${vehicle.id}`
                      : "/getaround/vehicules"
                  }
                  className="font-semibold text-accent-dark underline dark:text-accent-bright"
                >
                  prix d’achat
                </Link>{" "}
                et la durée (mois) sur la fiche véhicule.
              </div>
            )}
          </div>
        ) : null}
      </section>

      {isEmpty ? (
        <section className="anim-fade-up rounded-3xl border border-dashed border-accent/40 bg-white/80 p-5 shadow-soft dark:bg-ink-900/80 dark:border-accent/30">
          <p className="font-display text-xl text-ink-900 dark:text-ink-50">
            Ton bilan attend sa première course
          </p>
          <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
            Ajoute une location ou une dépense pour animer les graphiques et
            suivre ta marge.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/getaround/locations"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Ajouter une location
            </Link>
            <Link
              to="/getaround/depenses"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-900"
            >
              Ajouter une dépense
            </Link>
          </div>
        </section>
      ) : (
        <BilanCharts
          cashflow={bilan.cashflow}
          cumulative={bilan.cumulative}
          byCategory={bilan.byCategory}
        />
      )}
    </div>
  );
}
