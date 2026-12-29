"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { DownloadButton, EmptyWithLink, FrozenBadge } from "@/components/adminEmployees/benefits/ReportParts";
import PeriodPicker from "@/components/adminEmployees/prepayroll/PeriodPicker";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { pesos, quantityText } from "@/lib/adminEmployees/benefits";
import type { IPrepayrollPeriod } from "@/lib/adminEmployees/prepayroll";
import { vouchersExcelHref } from "@/lib/adminEmployees/routes";
import { filterVoucherRows, type IVoucherReport, type IVouchersView } from "@/lib/adminEmployees/vouchers";
import VoucherPanel, { MissingUidBadge } from "./VoucherPanel";

/** Regla con la que se calculó el periodo. */
const ruleText = ({ basis, workdays, amount, dayDiscount, hourDiscount }: IVoucherReport) =>
  basis === "day"
    ? `${pesos(dayDiscount)} por día${workdays === null ? "" : ` × ${workdays} ${workdays === 1 ? "día laborable" : "días laborables"}`} · descuento de ${pesos(hourDiscount)} por hora`
    : `${pesos(amount)} fijos por periodo · descuento de ${pesos(dayDiscount)} por día y ${pesos(hourDiscount)} por hora`;

function SummaryCards({ report }: { report: IVoucherReport }) {
  const cards = [
    { label: "Total de vales", value: pesos(report.total) },
    { label: "Empleados", value: String(report.rows.length) },
    ...(!report.uidHidden && report.missingUid > 0 ? [{ label: "Sin UID", value: String(report.missingUid) }] : []),
  ];
  return (
    <div className="stats stats-horizontal border-base-300 mb-3 w-full overflow-x-auto border lg:w-auto">
      {cards.map((card) => (
        <div key={card.label} className="stat px-4 py-2">
          <div className="stat-title text-xs">{card.label}</div>
          <div className="stat-value text-lg tabular-nums">{card.value}</div>
        </div>
      ))}
    </div>
  );
}

function VouchersTable({ view, report }: { view: IVouchersView; report: IVoucherReport }) {
  const [search, setSearch] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const canFilterMissing = !report.uidHidden && report.missingUid > 0;
  // En otro periodo puede que ya no falte ninguno: el filtro no se queda puesto sin poder quitarlo
  const missing = onlyMissing && canFilterMissing;
  const filtered = missing || !!search.trim();
  const rows = filterVoucherRows(report.rows, search, missing);
  const open = report.rows.find((row) => row.employee.id === openId);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <label className="input input-sm w-full sm:w-80">
          <Search className="size-4 opacity-50" aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar empleado"
            placeholder={report.uidHidden ? "Buscar por nombre o número" : "Buscar por nombre, número o UID"}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {canFilterMissing && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="checkbox checkbox-sm" checked={missing} onChange={(event) => setOnlyMissing(event.target.checked)} />
            Sin UID
          </label>
        )}
        <span className="text-base-content/60 text-sm" role="status">
          {filtered ? `${rows.length} de ${report.rows.length}` : report.rows.length} {report.rows.length === 1 ? "registro" : "registros"}
        </span>
      </div>
      {!rows.length ? (
        <StateMessage message="No se encontraron empleados." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>No.</th>
                <th>Empleado</th>
                {!report.uidHidden && <th>UID de vales</th>}
                <th className="text-right">Monto</th>
                <th className="text-right">Descuentos</th>
                <th className="text-right">Ajuste</th>
                <th className="text-right">Total</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.employee.id} className="hover:bg-base-200">
                  <td className="tabular-nums">{row.employee.employeeNumber}</td>
                  <td>
                    <span className="font-medium">{row.employee.name}</span>
                    {row.special && <span className="badge badge-sm badge-info ml-2 whitespace-nowrap">Monto especial</span>}
                  </td>
                  {!report.uidHidden && <td>{row.voucherUid ? <span className="font-mono">{row.voucherUid}</span> : <MissingUidBadge />}</td>}
                  <td className="text-right tabular-nums">{pesos(row.base)}</td>
                  <td className="text-right whitespace-nowrap tabular-nums">
                    {!row.discountAmount && !row.notCountedDays && "—"}
                    {row.discountAmount > 0 && <div>−{pesos(row.discountAmount)}</div>}
                    {row.notCountedDays > 0 && (
                      <div className="text-base-content/60 text-xs">
                        {quantityText("day", row.notCountedDays)} sin participar −{pesos(row.notCountedAmount)}
                      </div>
                    )}
                  </td>
                  <td className="text-right tabular-nums">{row.adjustmentAmount ? `−${pesos(row.adjustmentAmount)}` : "—"}</td>
                  <td className="text-right font-bold tabular-nums">{pesos(row.total)}</td>
                  <td className="text-right">
                    <button type="button" className="btn btn-ghost btn-xs" aria-label={`Ver vales de ${row.employee.name}`} onClick={() => setOpenId(row.employee.id)}>
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            {/* El total es de todos: con un filtro no cuadraría con los renglones a la vista */}
            {!filtered && (
              <tfoot>
                <tr>
                  <td colSpan={report.uidHidden ? 5 : 6} className="text-right">
                    Total
                  </td>
                  <td className="text-right font-bold tabular-nums">{pesos(report.total)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {open && <VoucherPanel row={open} report={report} period={view.period} onClose={() => setOpenId(null)} />}
    </>
  );
}

/**
 * Vales de despensa del periodo (solo lectura): mientras la prenómina está abierta es una vista previa; al cerrarla se
 * congela. Los montos y totales vienen del back; aquí solo se les da formato.
 */
export default function VouchersScreen({
  periods,
  year,
  period,
  view,
  error,
  timeZone,
  canSeeConfig,
}: {
  periods: IPrepayrollPeriod[];
  year: number;
  period: IPrepayrollPeriod | null;
  view: IVouchersView | null;
  error: string | null;
  timeZone: string;
  canSeeConfig: boolean;
}) {
  const report = view?.vouchers;
  return (
    <PendingNavigationRoot>
      <PageTitle title="Vales de despensa" />
      <PeriodPicker periods={periods} year={year} period={period}>
        {view && <FrozenBadge frozen={view.frozen} frozenAt={view.frozenAt} timeZone={timeZone} />}
      </PeriodPicker>

      {!periods.length ? (
        <StateMessage message={`No hay periodos de nómina en ${year}. Genéralos en Configuración → Periodos de nómina.`} />
      ) : (
        <PendingSwap skeleton={<TableSkeleton columns={8} rows={8} />}>
          {error || !view ? (
            <StateMessage variant="error" message={error ?? "No se pudieron cargar los vales de despensa."} />
          ) : !report ? (
            <EmptyWithLink message="Los vales están apagados." tab="vouchers" linkText="Ir a Configuración → Vales" canSeeConfig={canSeeConfig} />
          ) : (
            <>
              <SummaryCards report={report} />
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-base-content/70 text-sm">{ruleText(report)}</p>
                <DownloadButton href={vouchersExcelHref(view.period.id)} fallback="vales.xlsx" />
              </div>
              {!report.rows.length ? <StateMessage message="Nadie recibe vales en este periodo." /> : <VouchersTable view={view} report={report} />}
            </>
          )}
        </PendingSwap>
      )}
    </PendingNavigationRoot>
  );
}
