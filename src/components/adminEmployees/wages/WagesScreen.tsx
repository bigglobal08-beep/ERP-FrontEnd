"use client";

import { Banknote, Layers, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Pagination from "@/components/ui/list/Pagination";
import SelectionBar from "@/components/ui/list/SelectionBar";
import useListSelection from "@/components/ui/list/useListSelection";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn, safeZone } from "@/lib/adminEmployees/attendance";
import type { IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import {
  formatWage,
  WAGE_SOURCE_LABELS,
  WAGE_SOURCES,
  type IWageChange,
  type IWageFilter,
  type IWageRow,
  type WageSource,
} from "@/lib/adminEmployees/wages";
import { EmployeeSelectionFilters, SelectionFooter, useSelectionFilter, useUpdateParams } from "../employeeSelection";
import WageChangeDialog, { type WageTarget } from "./WageChangeDialog";
import WageHistoryPanel, { WageBeforeAfter, WageDifference, WageSourceBadge } from "./WageHistoryPanel";

export type WagesTab = "wages" | "history";

const FILTER_KEYS = ["search", "departmentId", "positionId", "branchId"] as const;

function Tabs({ tab }: { tab: WagesTab }) {
  const update = useUpdateParams();
  const tabs: { value: WagesTab; label: string }[] = [
    { value: "wages", label: "Salarios" },
    { value: "history", label: "Historial" },
  ];
  return (
    <div role="tablist" className="tabs tabs-border mb-3 overflow-x-auto">
      {tabs.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={tab === item.value}
          className={`tab whitespace-nowrap ${tab === item.value ? "tab-active" : ""}`}
          // Cada pestaña empieza sin filtros
          onClick={() => update({ tab: item.value === "history" ? "history" : "" }, true)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function LastChangeCell({ change, timeZone }: { change: IWageRow["lastChange"]; timeZone: string }) {
  if (!change) return <span className="text-base-content/60">—</span>;
  const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: safeZone(timeZone) }).format(
    new Date(change.at),
  );
  return (
    <span className="flex flex-col">
      <span className="whitespace-nowrap tabular-nums">{date}</span>
      <span className="text-base-content/60 line-clamp-1 max-w-56 text-xs break-words">
        {change.reason || WAGE_SOURCE_LABELS[change.source]}
      </span>
    </span>
  );
}

function WagesTable({
  rows,
  total,
  page,
  limit,
  error,
  options,
  withBranches,
  canUpdate,
  timeZone,
}: {
  rows: IWageRow[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  options: IEmployeeFormOptions;
  withBranches: boolean;
  canUpdate: boolean;
  timeZone: string;
}) {
  const router = useRouter();
  const [history, setHistory] = useState<IWageRow | null>(null);
  const [target, setTarget] = useState<WageTarget | null>(null);

  // Los filtros actuales: con "Seleccionar los N del filtro" se mandan en lugar de los ids
  const filter: IWageFilter = useSelectionFilter(FILTER_KEYS);
  // La selección se conserva entre páginas y se limpia al cambiar los filtros
  const selection = useListSelection(
    rows.map((row) => row.id),
    total,
    JSON.stringify(filter),
  );

  const openChange = () =>
    setTarget(selection.allMatching ? { kind: "filter", filter, count: total } : { kind: "ids", ids: selection.ids });

  return (
    <>
      <EmployeeSelectionFilters options={options} withBranches={withBranches} />
      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} checkbox={canUpdate} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No se encontraron empleados activos con estos filtros." />
        ) : (
          <>
            {canUpdate && <SelectionBar selection={selection} noun="empleados" />}
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    {canUpdate && (
                      <th className="w-0">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          aria-label="Seleccionar la página"
                          checked={selection.allMatching || selection.allOnPage}
                          ref={(input) => {
                            if (input) input.indeterminate = !selection.allMatching && selection.someOnPage;
                          }}
                          onChange={selection.togglePage}
                        />
                      </th>
                    )}
                    <th className="text-right">No.</th>
                    <th>Nombre</th>
                    <th>Departamento</th>
                    <th>Puesto</th>
                    <th className="text-right">Salario diario</th>
                    <th>Último cambio</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const selected = selection.allMatching || selection.isSelected(row.id);
                    return (
                      <tr key={row.id} className={`hover:bg-base-200 ${selected ? "bg-base-200" : ""}`}>
                        {canUpdate && (
                          <td>
                            <input
                              type="checkbox"
                              className="checkbox checkbox-sm"
                              aria-label={`Seleccionar a ${row.name}`}
                              checked={selected}
                              disabled={selection.allMatching}
                              onChange={() => selection.toggle(row.id)}
                            />
                          </td>
                        )}
                        <td className="text-right tabular-nums">{row.employeeNumber}</td>
                        <td>
                          <button
                            type="button"
                            className="link link-hover text-left font-medium"
                            title="Ver historial de salario"
                            onClick={() => setHistory(row)}
                          >
                            {row.name}
                          </button>
                        </td>
                        <td>{row.department?.name ?? "-"}</td>
                        <td>{row.position?.name ?? "-"}</td>
                        <td className="text-right tabular-nums whitespace-nowrap">
                          {row.dailyWage == null ? (
                            <span className="text-base-content/60">Sin capturar</span>
                          ) : (
                            formatWage(row.dailyWage)
                          )}
                        </td>
                        <td>
                          <LastChangeCell change={row.lastChange} timeZone={timeZone} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {canUpdate && (
        <SelectionFooter count={selection.count} onClear={selection.clear}>
          <button type="button" className="btn btn-neutral btn-sm" onClick={openChange}>
            <Banknote className="size-4" aria-hidden="true" />
            Cambiar salario
          </button>
        </SelectionFooter>
      )}

      {target && (
        <WageChangeDialog
          target={target}
          onClose={() => setTarget(null)}
          onApplied={() => {
            selection.clear();
            router.refresh();
          }}
          onDeselect={selection.deselect}
        />
      )}
      {history && (
        <WageHistoryPanel
          employeeId={history.id}
          employeeName={`#${history.employeeNumber} ${history.name}`}
          timeZone={timeZone}
          onClose={() => setHistory(null)}
        />
      )}
    </>
  );
}

function HistoryTable({
  changes,
  total,
  page,
  limit,
  error,
  source,
  batchId,
  timeZone,
}: {
  changes: IWageChange[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  source: WageSource | null;
  batchId: string | null;
  timeZone: string;
}) {
  const update = useUpdateParams();
  // Un cambio de Salarios: todos los empleados de esa misma aplicación
  const showBatch = (change: IWageChange) => {
    if (change.source === "wages" && change.batchId) update({ batchId: change.batchId, source: "" });
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select
          aria-label="Filtrar por origen"
          className="select select-sm w-44"
          value={source ?? ""}
          onChange={(event) => update({ source: event.target.value, batchId: "" })}
        >
          <option value="">Origen: todos</option>
          {WAGE_SOURCES.map((value) => (
            <option key={value} value={value}>
              {WAGE_SOURCE_LABELS[value]}
            </option>
          ))}
        </select>
        {batchId && (
          <span className="badge badge-soft badge-primary gap-1">
            <Layers className="size-3.5" aria-hidden="true" />
            Un solo cambio de Salarios
            <button
              type="button"
              aria-label="Ver todo el historial"
              className="cursor-pointer"
              onClick={() => update({ batchId: "" })}
            >
              <X className="size-3.5" />
            </button>
          </span>
        )}
      </div>
      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !changes.length ? (
          <StateMessage message="No hay cambios de salario con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Fecha y hora</th>
                    <th>Empleado</th>
                    <th>Antes → Después</th>
                    <th className="text-right">Diferencia</th>
                    <th>Origen</th>
                    <th>Motivo</th>
                    <th>Quién</th>
                  </tr>
                </thead>
                <tbody>
                  {changes.map((change) => {
                    const batch = change.source === "wages" && !!change.batchId && !batchId;
                    return (
                      <tr
                        key={change.id}
                        className={`hover:bg-base-200 ${batch ? "cursor-pointer" : ""}`}
                        onClick={batch ? () => showBatch(change) : undefined}
                      >
                        <td className="whitespace-nowrap tabular-nums">{formatDateTimeIn(change.at, timeZone)}</td>
                        <td className="min-w-40">
                          {change.employee ? `#${change.employee.employeeNumber} ${change.employee.name}` : "—"}
                        </td>
                        <td>
                          <WageBeforeAfter before={change.before} after={change.after} />
                        </td>
                        <td className="text-right">
                          <WageDifference value={change.difference} />
                        </td>
                        <td>
                          <WageSourceBadge source={change.source} />
                        </td>
                        <td className="max-w-64 min-w-40 text-sm">
                          {change.reason ? <span className="line-clamp-2 break-words">{change.reason}</span> : "—"}
                          {batch && (
                            <button
                              type="button"
                              className="link link-primary block text-xs"
                              onClick={(event) => {
                                event.stopPropagation();
                                showBatch(change);
                              }}
                            >
                              Ver todo este cambio
                            </button>
                          )}
                        </td>
                        <td className="whitespace-nowrap">{change.by.name}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>
    </>
  );
}

/**
 * Salarios: el salario diario de uno o varios empleados a la vez (pestaña Salarios) y todo cambio registrado
 * (pestaña Historial). Clic en el nombre abre el historial del empleado en un panel lateral.
 */
export default function WagesScreen(
  props: { tab: WagesTab; timeZone: string } & (
    | ({ tab: "wages" } & Omit<Parameters<typeof WagesTable>[0], "timeZone">)
    | ({ tab: "history" } & Omit<Parameters<typeof HistoryTable>[0], "timeZone">)
  ),
) {
  return (
    <PendingNavigationRoot>
      <PageTitle title="Salarios" />
      <Tabs tab={props.tab} />
      {props.tab === "wages" ? <WagesTable {...props} /> : <HistoryTable {...props} />}
    </PendingNavigationRoot>
  );
}
