"use client";

import { ChevronDown, ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import PeriodPicker from "@/components/adminEmployees/prepayroll/PeriodPicker";
import { downloadXlsx } from "@/components/ui/downloadXlsx";
import FormTabs from "@/components/ui/form/FormTabs";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  pesos,
  quantityText,
  type IAttendanceBonusReport,
  type IBenefits,
  type IVoucherRow,
} from "@/lib/adminEmployees/benefits";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import type { IPrepayrollPeriod } from "@/lib/adminEmployees/prepayroll";
import {
  annualPremiumExcelHref,
  attendanceBonusExcelHref,
  employeeConfigTabHref,
  fixedBonusExcelHref,
  vouchersExcelHref,
} from "@/lib/adminEmployees/routes";

type TabId = "vouchers" | "attendance" | "fixed" | "premium";
type BonusRule = { enabled: boolean; frequency: "monthly" | "period" } | null;

function DownloadButton({ href, fallback }: { href: string; fallback: string }) {
  return (
    <button type="button" className="btn btn-sm" onClick={() => void downloadXlsx(href, fallback)}>
      <Download className="size-4" aria-hidden="true" />
      Descargar Excel
    </button>
  );
}

/** Estado vacío con enlace a la pestaña de Configuración (solo con permiso de verla). */
function EmptyWithLink({
  message,
  tab,
  linkText,
  canSeeConfig,
}: {
  message: string;
  tab: string;
  linkText: string;
  canSeeConfig: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <StateMessage message={message} />
      {canSeeConfig && (
        <Link href={employeeConfigTabHref(tab)} className="link link-primary text-sm">
          {linkText}
        </Link>
      )}
    </div>
  );
}

// ---- Resumen ----

function SummaryCards({ benefits }: { benefits: IBenefits }) {
  const premium = benefits.annualPremium;
  const cards = [
    ...(benefits.vouchers ? [{ label: "Vales", value: pesos(benefits.vouchers.total), sub: null as string | null }] : []),
    ...(benefits.attendanceBonus
      ? [
          {
            label: "Bono de asistencia",
            value: pesos(benefits.attendanceBonus.total),
            sub: `${benefits.attendanceBonus.winners} lo ${benefits.attendanceBonus.winners === 1 ? "gana" : "ganan"}`,
          },
        ]
      : []),
    ...benefits.fixedBonuses.map((bonus) => ({ label: bonus.name, value: pesos(bonus.total), sub: null })),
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

// ---- Vales ----

/** "2 días · 3.5 h" (solo lo que hay). */
const daysAndHours = (row: IVoucherRow) =>
  [
    row.discountDays ? quantityText("day", row.discountDays) : null,
    row.discountHours ? quantityText("hours", row.discountHours) : null,
  ]
    .filter(Boolean)
    .join(" · ");

function VoucherDetails({ row }: { row: IVoucherRow }) {
  if (!row.details.length) return <p className="text-base-content/60 py-1 text-sm">Sin descuentos de incidencias.</p>;
  return (
    <table className="table table-xs">
      <thead>
        <tr>
          <th>Clave</th>
          <th>Fecha de la incidencia</th>
          <th>Fecha de nómina</th>
          <th className="text-right">Cantidad</th>
          <th className="text-right">Monto</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {row.details.map((detail) => (
          <tr key={detail.key}>
            <td className="font-mono">{detail.code}</td>
            <td>{formatShortDate(detail.incidenceDate)}</td>
            <td>{detail.payrollDate ? formatShortDate(detail.payrollDate) : "—"}</td>
            <td className="text-right tabular-nums">{quantityText(detail.unit, detail.quantity)}</td>
            <td className="text-right tabular-nums">{pesos(detail.amount)}</td>
            <td>{detail.adjustment && <span className="badge badge-xs badge-secondary">Ajuste</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function VouchersTab({ benefits, canSeeConfig }: { benefits: IBenefits; canSeeConfig: boolean }) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const vouchers = benefits.vouchers;
  if (!vouchers) {
    return (
      <EmptyWithLink
        message="Los vales están apagados."
        tab="vouchers"
        linkText="Ir a Configuración → Vales"
        canSeeConfig={canSeeConfig}
      />
    );
  }
  const toggle = (id: string) => setExpanded((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-base-content/70 text-sm">
          Monto {pesos(vouchers.amount)} por periodo · descuento {pesos(vouchers.dayDiscount)} por día y{" "}
          {pesos(vouchers.hourDiscount)} por hora
        </p>
        <DownloadButton href={vouchersExcelHref(benefits.period.id)} fallback="vales.xlsx" />
      </div>
      {!vouchers.rows.length ? (
        <StateMessage message="Nadie recibe vales en este periodo." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th className="w-8" />
                <th>No.</th>
                <th>Empleado</th>
                <th className="text-right">Monto</th>
                <th className="text-right">Días sin participar</th>
                <th className="text-right">Descuento del periodo</th>
                <th className="text-right">Ajuste de periodos anteriores</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.rows.map((row) => {
                const open = expanded.includes(row.employee.id);
                return (
                  <Fragment key={row.employee.id}>
                    <tr className="hover:bg-base-200 cursor-pointer" onClick={() => toggle(row.employee.id)}>
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs btn-square"
                          aria-label={open ? "Ocultar detalle" : "Ver detalle"}
                          aria-expanded={open}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle(row.employee.id);
                          }}
                        >
                          {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                      </td>
                      <td className="tabular-nums">{row.employee.employeeNumber}</td>
                      <td>
                        <span className="font-medium">{row.employee.name}</span>
                        {row.special && <span className="badge badge-sm badge-info ml-2 whitespace-nowrap">Monto especial</span>}
                      </td>
                      <td className="text-right tabular-nums">{pesos(row.base)}</td>
                      <td className="text-right tabular-nums">
                        {row.notCountedDays ? (
                          <>
                            <div>{quantityText("day", row.notCountedDays)}</div>
                            <div className="text-base-content/60 text-xs">-{pesos(row.notCountedAmount)}</div>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-right tabular-nums">
                        {row.discountAmount ? (
                          <>
                            <div>{daysAndHours(row) || "—"}</div>
                            <div className="text-base-content/60 text-xs">-{pesos(row.discountAmount)}</div>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-right tabular-nums">
                        {row.adjustmentAmount ? `-${pesos(row.adjustmentAmount)}` : "—"}
                      </td>
                      <td className="text-right font-bold tabular-nums">{pesos(row.total)}</td>
                    </tr>
                    {open && (
                      <tr className="bg-base-200/50">
                        <td />
                        <td colSpan={7}>
                          <VoucherDetails row={row} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={7} className="text-right">
                  Total
                </td>
                <td className="text-right font-bold tabular-nums">{pesos(vouchers.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </>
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
  { id: "vouchers", label: "Vales" },
  { id: "attendance", label: "Asistencia perfecta" },
  { id: "fixed", label: "Bonos fijos" },
  { id: "premium", label: "Prima anual" },
];

/**
 * Bonos y vales del periodo (solo lectura): mientras la prenómina está abierta es una vista previa; al cerrarla se
 * congela. Los montos y totales vienen del back; aquí solo se les da formato.
 */
export default function BenefitsScreen({
  periods,
  year,
  period,
  benefits,
  error,
  timeZone,
  canSeeConfig,
  bonusRule,
}: {
  periods: IPrepayrollPeriod[];
  year: number;
  period: IPrepayrollPeriod | null;
  benefits: IBenefits | null;
  error: string | null;
  timeZone: string;
  canSeeConfig: boolean;
  bonusRule: BonusRule;
}) {
  const [tab, setTab] = useState<TabId>("vouchers");

  return (
    <PendingNavigationRoot>
      <PageTitle title="Bonos y vales" />
      <PeriodPicker periods={periods} year={year} period={period}>
        {benefits &&
          (benefits.frozen ? (
            <>
              <span className="badge badge-sm badge-ghost">Congelado</span>
              {benefits.frozenAt && (
                <span className="text-base-content/60 text-xs">el {formatDateTimeIn(benefits.frozenAt, timeZone)}</span>
              )}
            </>
          ) : (
            <>
              <span className="badge badge-sm badge-warning">Vista previa</span>
              <span className="text-base-content/60 text-xs">Cambia con las incidencias hasta cerrar la prenómina</span>
            </>
          ))}
      </PeriodPicker>

      {!periods.length ? (
        <StateMessage message={`No hay periodos de nómina en ${year}. Genéralos en Configuración → Periodos de nómina.`} />
      ) : (
        <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
          {error || !benefits ? (
            <StateMessage variant="error" message={error ?? "No se pudieron cargar los bonos y vales."} />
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
                {tab === "vouchers" && <VouchersTab benefits={benefits} canSeeConfig={canSeeConfig} />}
                {tab === "attendance" && <AttendanceTab benefits={benefits} bonusRule={bonusRule} canSeeConfig={canSeeConfig} />}
                {tab === "fixed" && <FixedBonusesTab benefits={benefits} canSeeConfig={canSeeConfig} />}
                {tab === "premium" && <AnnualPremiumTab benefits={benefits} canSeeConfig={canSeeConfig} />}
              </div>
            </>
          )}
        </PendingSwap>
      )}
    </PendingNavigationRoot>
  );
}
