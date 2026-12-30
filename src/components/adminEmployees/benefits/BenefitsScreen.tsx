"use client";

import Link from "next/link";
import { useState } from "react";
import PeriodPicker from "@/components/adminEmployees/prepayroll/PeriodPicker";
import FormTabs from "@/components/ui/form/FormTabs";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { pesos, type IAttendanceBonusReport, type IBenefits } from "@/lib/adminEmployees/benefits";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import type { IPrepayrollPeriod } from "@/lib/adminEmployees/prepayroll";
import {
  annualPremiumExcelHref,
  attendanceBonusExcelHref,
  employeeConfigTabHref,
  fixedBonusExcelHref,
} from "@/lib/adminEmployees/routes";
import { DownloadButton, EmptyWithLink, FrozenBadge } from "./ReportParts";

type TabId = "attendance" | "fixed" | "premium";
/** Pestañas de Configuración que el usuario puede ver: solo esas llevan enlace. */
type ConfigLinks = { attendanceBonus: boolean; fixedBonuses: boolean; annualPremium: boolean };
type BonusRule = { enabled: boolean; frequency: "monthly" | "period" } | null;

// ---- Resumen ----

function SummaryCards({ benefits }: { benefits: IBenefits }) {
  const premium = benefits.annualPremium;
  const cards = [
    ...(benefits.attendanceBonus
      ? [
          {
            label: "Bono de asistencia",
            value: pesos(benefits.attendanceBonus.total),
            sub: `${benefits.attendanceBonus.winners} lo ${benefits.attendanceBonus.winners === 1 ? "gana" : "ganan"}`,
          },
        ]
      : []),
    ...benefits.fixedBonuses.map((bonus) => ({ label: bonus.name, value: pesos(bonus.total), sub: null as string | null })),
    ...(premium && premium.rows.length && !premium.moneyHidden
      ? [
          {
            label: "Prima anual",
            value: pesos(premium.total ?? 0),
            sub: `${premium.rows.length} ${premium.rows.length === 1 ? "cumple" : "cumplen"} años`,
          },
        ]
      : []),
  ];
  if (!cards.length) return null;
  return (
    <div className="stats stats-horizontal border-base-300 mb-3 w-full overflow-x-auto border lg:w-auto">
      {cards.map((card) => (
        <div key={card.label} className="stat px-4 py-2">
          <div className="stat-title text-xs">{card.label}</div>
          <div className="stat-value text-lg tabular-nums">{card.value}</div>
          {card.sub && <div className="stat-desc">{card.sub}</div>}
        </div>
      ))}
    </div>
  );
}

// ---- Asistencia perfecta ----

const MAX_REASONS = 3;

function Reasons({ reasons }: { reasons: string[] }) {
  if (!reasons.length) return <span className="text-base-content/50">—</span>;
  const shown = reasons.slice(0, MAX_REASONS);
  const rest = reasons.length - shown.length;
  return (
    <div className="text-sm">
      {shown.map((reason, index) => (
        <div key={index}>{reason}</div>
      ))}
      {rest > 0 && (
        <span className="tooltip tooltip-left" data-tip={reasons.slice(MAX_REASONS).join(" · ")}>
          <span className="badge badge-sm badge-ghost">+{rest}</span>
        </span>
      )}
    </div>
  );
}

function AttendanceTab({
  benefits,
  bonusRule,
  canSeeConfig,
}: {
  benefits: IBenefits;
  bonusRule: BonusRule;
  canSeeConfig: boolean;
}) {
  const [show, setShow] = useState<"all" | "won" | "lost">("all");
  const bonus: IAttendanceBonusReport | null = benefits.attendanceBonus;
  if (!bonus) {
    // Sin permiso de ver la configuración no se sabe cuál de los dos casos es
    const message = !bonusRule
      ? "El bono está apagado o en este periodo no termina ningún mes."
      : bonusRule.enabled && bonusRule.frequency === "monthly"
        ? "En este periodo no termina ningún mes."
        : "El bono está apagado.";
    return (
      <EmptyWithLink
        message={message}
        tab="attendanceBonus"
        linkText="Ir a Configuración → Bono de asistencia"
        canSeeConfig={canSeeConfig}
      />
    );
  }
  const rows = bonus.rows.filter((row) => show === "all" || (show === "won") === row.won);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">{bonus.label}</h2>
          <p className="text-base-content/60 text-xs">
            Del {formatShortDate(bonus.from)} al {formatShortDate(bonus.to)} · {pesos(bonus.amount)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="join">
            {(
              [
                ["all", "Todos"],
                ["won", "Lo ganan"],
                ["lost", "No lo ganan"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`btn btn-sm join-item ${show === value ? "btn-active" : ""}`}
                aria-pressed={show === value}
                onClick={() => setShow(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <DownloadButton href={attendanceBonusExcelHref(benefits.period.id)} fallback="bono-asistencia.xlsx" />
        </div>
      </div>
      {!bonus.complete && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          {bonus.frequency === "monthly"
            ? "El mes todavía no termina: es una vista previa."
            : "El periodo todavía no termina: es una vista previa."}
        </div>
      )}
      {!rows.length ? (
        <StateMessage message="No hay empleados con este filtro." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>No.</th>
                <th>Empleado</th>
                <th>Resultado</th>
                <th>Motivo</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.employee.id} className="align-top">
                  <td className="tabular-nums">{row.employee.employeeNumber}</td>
                  <td className="font-medium">{row.employee.name}</td>
                  <td className="whitespace-nowrap">
                    {row.won ? (
                      <span className="badge badge-sm badge-success">Lo gana · {pesos(row.amount)}</span>
                    ) : (
                      <span className="badge badge-sm badge-ghost">No</span>
                    )}
                  </td>
                  <td>
                    <Reasons reasons={row.reasons} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="text-right">
                  {bonus.winners} lo {bonus.winners === 1 ? "gana" : "ganan"}
                </td>
                <td className="font-bold tabular-nums">{pesos(bonus.total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
  );
}

// ---- Bonos fijos ----

function FixedBonusesTab({ benefits, canSeeConfig }: { benefits: IBenefits; canSeeConfig: boolean }) {
  if (!benefits.fixedBonuses.length) {
    return (
      <EmptyWithLink
        message="No hay bonos fijos en este periodo."
        tab="fixedBonuses"
        linkText="Ir a Configuración → Bonos fijos"
        canSeeConfig={canSeeConfig}
      />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {benefits.fixedBonuses.map((bonus) => (
        <section key={bonus.bonusId} className="border-base-300 rounded-box border p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{bonus.name}</h2>
            <DownloadButton href={fixedBonusExcelHref(benefits.period.id, bonus.bonusId)} fallback="bono.xlsx" />
          </div>
          {!bonus.rows.length ? (
            <StateMessage message="Sin asignados en este periodo." />
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Empleado</th>
                    {bonus.requiresLocation && <th>Ubicación</th>}
                    <th className="text-right">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {bonus.rows.map((row) => (
                    <tr key={row.employee.id}>
                      <td className="tabular-nums">{row.employee.employeeNumber}</td>
                      <td className="font-medium">{row.employee.name}</td>
                      {bonus.requiresLocation && <td>{row.location ?? "—"}</td>}
                      <td className="text-right tabular-nums">{pesos(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={bonus.requiresLocation ? 3 : 2} className="text-right">
                      Total
                    </td>
                    <td className="text-right font-bold tabular-nums">{pesos(bonus.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

// ---- Prima anual ----

const missingWageText = (count: number, frozen: boolean) =>
  frozen
    ? `${count} ${count === 1 ? "se cerró" : "se cerraron"} sin salario capturado: su prima quedó sin monto.`
    : `${count} sin salario capturado: su prima no se calcula. Captúralo antes de cerrar la prenómina, porque al cerrarla se congela.`;

function AnnualPremiumTab({ benefits, canSeeConfig }: { benefits: IBenefits; canSeeConfig: boolean }) {
  const premium = benefits.annualPremium;
  if (!premium) return <StateMessage message="Este periodo se cerró antes de que existiera la prima anual." />;
  const showMoney = !premium.moneyHidden;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-base-content/70 text-sm">
          Prima del{" "}
          {canSeeConfig ? (
            <Link href={employeeConfigTabHref("annualPremium")} className="link link-primary">
              {premium.percent}%
            </Link>
          ) : (
            `${premium.percent}%`
          )}{" "}
          sobre los días de vacaciones
        </p>
        <DownloadButton href={annualPremiumExcelHref(benefits.period.id)} fallback="prima-anual.xlsx" />
      </div>
      {!showMoney && (
        <div role="note" className="alert alert-info alert-soft mb-3 text-sm">
          No tienes permiso para ver salarios; se muestra solo quién cumple.
        </div>
      )}
      {premium.missingWage > 0 && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          {missingWageText(premium.missingWage, benefits.frozen)}
        </div>
      )}
      {!premium.rows.length ? (
        <StateMessage message="Nadie cumple años de antigüedad en este periodo." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>No.</th>
                <th>Empleado</th>
                <th>Ingreso</th>
                <th>Aniversario</th>
                <th className="text-right">Años</th>
                <th className="text-right">Días de vacaciones</th>
                {showMoney && (
                  <>
                    <th className="text-right">Salario diario</th>
                    <th className="text-right">Prima</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {premium.rows.map((row) => (
                // Con un reingreso, el mismo empleado podría salir dos veces
                <tr key={`${row.employee.id}-${row.anniversaryDate}`}>
                  <td className="tabular-nums">{row.employee.employeeNumber}</td>
                  <td>
                    <span className="font-medium">{row.employee.name}</span>
                    {row.terminationDate && (
                      <span
                        className="tooltip tooltip-right ml-2"
                        data-tip="Cumplió antes de su baja. Revisa que no se le haya pagado en su finiquito"
                      >
                        <span className="badge badge-sm badge-warning whitespace-nowrap">
                          Baja el {formatShortDate(row.terminationDate)}
                        </span>
                      </span>
                    )}
                    {row.position && <div className="text-base-content/60 text-xs">{row.position}</div>}
                  </td>
                  <td className="whitespace-nowrap">{formatShortDate(row.hireDate)}</td>
                  <td className="whitespace-nowrap">{formatShortDate(row.anniversaryDate)}</td>
                  <td className="text-right tabular-nums">{row.years}</td>
                  <td className="text-right tabular-nums">{row.vacationDays}</td>
                  {showMoney && (
                    <>
                      <td className="text-right tabular-nums">{row.dailyWage === null ? "—" : pesos(row.dailyWage)}</td>
                      <td className="text-right font-bold tabular-nums">
                        {row.amount === null ? (
                          <span className="badge badge-sm badge-warning font-normal whitespace-nowrap">Sin salario</span>
                        ) : (
                          pesos(row.amount)
                        )}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
            {showMoney && (
              <tfoot>
                <tr>
                  <td colSpan={7} className="text-right">
                    Total
                  </td>
                  <td className="text-right font-bold tabular-nums">{pesos(premium.total ?? 0)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </>
  );
}

// ---- Pantalla ----

const TABS = [
  { id: "attendance", label: "Asistencia perfecta" },
  { id: "fixed", label: "Bonos fijos" },
  { id: "premium", label: "Prima anual" },
];

/**
 * Bonos del periodo (solo lectura): mientras la prenómina está abierta es una vista previa; al cerrarla se
 * congela. Los montos y totales vienen del back; aquí solo se les da formato.
 */
export default function BenefitsScreen({
  periods,
  year,
  period,
  benefits,
  error,
  timeZone,
  configLinks,
  bonusRule,
}: {
  periods: IPrepayrollPeriod[];
  year: number;
  period: IPrepayrollPeriod | null;
  benefits: IBenefits | null;
  error: string | null;
  timeZone: string;
  configLinks: ConfigLinks;
  bonusRule: BonusRule;
}) {
  const [tab, setTab] = useState<TabId>("attendance");

  return (
    <PendingNavigationRoot>
      <PageTitle title="Bonos" />
      <PeriodPicker periods={periods} year={year} period={period}>
        {benefits && <FrozenBadge frozen={benefits.frozen} frozenAt={benefits.frozenAt} timeZone={timeZone} />}
      </PeriodPicker>

      {!periods.length ? (
        <StateMessage message={`No hay periodos de nómina en ${year}. Genéralos en Configuración → Periodos de nómina.`} />
      ) : (
        <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
          {error || !benefits ? (
            <StateMessage variant="error" message={error ?? "No se pudieron cargar los bonos."} />
          ) : (
            <>
              <SummaryCards benefits={benefits} />
              <FormTabs
                // Mientras el back no mande la prima, su pestaña no sale
                tabs={TABS.map((item) => ({ ...item, hidden: item.id === "premium" && benefits.annualPremium === undefined }))}
                value={tab}
                onChange={(id) => setTab(id as TabId)}
              />
              <div className="mt-3">
                {tab === "attendance" && <AttendanceTab benefits={benefits} bonusRule={bonusRule} canSeeConfig={configLinks.attendanceBonus} />}
                {tab === "fixed" && <FixedBonusesTab benefits={benefits} canSeeConfig={configLinks.fixedBonuses} />}
                {tab === "premium" && <AnnualPremiumTab benefits={benefits} canSeeConfig={configLinks.annualPremium} />}
              </div>
            </>
          )}
        </PendingSwap>
      )}
    </PendingNavigationRoot>
  );
}
