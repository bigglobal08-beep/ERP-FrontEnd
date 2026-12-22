"use client";

import { UserCheck, UserX } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Pagination from "@/components/ui/list/Pagination";
import SelectionBar from "@/components/ui/list/SelectionBar";
import useListSelection from "@/components/ui/list/useListSelection";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate, type IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import {
  PARTICIPATION_STATUS_LABELS,
  PARTICIPATION_STATUSES,
  type IParticipationExtra,
  type IParticipationFilter,
  type IParticipationRow,
  type ParticipationStatus,
} from "@/lib/adminEmployees/participation";
import { EmployeeSelectionFilters, SelectionFooter, useSelectionFilter, useUpdateParams } from "../employeeSelection";
import { ExcludeParticipationDialog, IncludeParticipationDialog, type ParticipationTarget } from "./ParticipationDialogs";

const FILTER_KEYS = ["search", "departmentId", "positionId", "branchId", "status"] as const;

const CARD_TONE: Record<ParticipationStatus, string> = {
  participates: "text-success",
  scheduled: "text-info",
  excluded: "text-base-content/60",
};
const CARD_LABELS: Record<ParticipationStatus, string> = {
  participates: "Participan",
  scheduled: "Programados",
  excluded: "Excluidos",
};

/** Tarjetas con los activos por estado (sin filtros). Clic: filtra por ese estado; otra vez, lo quita. */
function SummaryCards({ summary, status }: { summary: IParticipationExtra["summary"]; status: ParticipationStatus | null }) {
  const update = useUpdateParams();
  return (
    <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      {PARTICIPATION_STATUSES.map((value) => {
        const active = status === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            className={`rounded-box border p-3 text-left transition-colors ${active ? "border-primary bg-primary/5" : "border-base-300 hover:bg-base-200"}`}
            onClick={() => update({ status: active ? "" : value })}
          >
            <span className="text-base-content/70 block text-sm">{CARD_LABELS[value]}</span>
            <span className={`text-2xl font-semibold tabular-nums ${CARD_TONE[value]}`}>{summary[value]}</span>
          </button>
        );
      })}
    </div>
  );
}

function StatusChip({ row }: { row: IParticipationRow }) {
  const since = row.reportsParticipation.since;
  if (row.status === "participates") {
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <span className="badge badge-soft badge-success badge-sm">Participa</span>
        {since && <span className="text-base-content/60 text-xs whitespace-nowrap">desde {formatShortDate(since)}</span>}
      </span>
    );
  }
  if (row.status === "scheduled") {
    return <span className="badge badge-soft badge-info badge-sm whitespace-nowrap">Desde {formatShortDate(since)}</span>;
  }
  return <span className="badge badge-soft badge-neutral badge-sm">Excluido</span>;
}

/**
 * Participación en reportes: incluir o excluir de los cálculos a varios empleados a la vez. No afecta los datos
 * de RH ni el checado.
 */
export default function ParticipationScreen({
  rows,
  total,
  page,
  limit,
  error,
  extra,
  options,
  withBranches,
  canUpdate,
}: {
  rows: IParticipationRow[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  extra: IParticipationExtra;
  options: IEmployeeFormOptions;
  withBranches: boolean;
  canUpdate: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const update = useUpdateParams();
  const [dialog, setDialog] = useState<{ action: "include" | "exclude"; target: ParticipationTarget } | null>(null);
  const rawStatus = searchParams.get("status");
  const status = PARTICIPATION_STATUSES.includes(rawStatus as ParticipationStatus) ? (rawStatus as ParticipationStatus) : null;

  // Con "Seleccionar los N del filtro" se mandan los filtros actuales, incluido el estado
  const filter: IParticipationFilter = useSelectionFilter(FILTER_KEYS) as IParticipationFilter;
  // La selección se conserva entre páginas y se limpia al cambiar los filtros
  const selection = useListSelection(
    rows.map((row) => row.id),
    total,
    JSON.stringify(filter),
  );

  const open = (action: "include" | "exclude") =>
    setDialog({
      action,
      target: selection.allMatching ? { kind: "filter", filter, count: total } : { kind: "ids", ids: selection.ids },
    });
  const done = () => {
    selection.clear();
    router.refresh();
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Participación en reportes" />
      <SummaryCards summary={extra.summary} status={status} />
      <p className="text-base-content/70 mb-3 text-sm">
        Los excluidos no cuentan en faltas automáticas, prenómina, vales, bonos ni reportes del checador. Pueden seguir checando.
      </p>
      <EmployeeSelectionFilters options={options} withBranches={withBranches}>
        <select
          aria-label="Filtrar por estado"
          className="select select-sm w-40"
          value={status ?? ""}
          onChange={(event) => update({ status: event.target.value })}
        >
          <option value="">Estado: todos</option>
          {PARTICIPATION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {PARTICIPATION_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </EmployeeSelectionFilters>

      <PendingSwap skeleton={<TableSkeleton columns={6} rows={8} checkbox={canUpdate} />}>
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
                    <th>Estado</th>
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
                        <td className="font-medium">{row.name}</td>
                        <td>{row.department?.name ?? "-"}</td>
                        <td>{row.position?.name ?? "-"}</td>
                        <td>
                          <StatusChip row={row} />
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
          <button type="button" className="btn btn-outline btn-warning btn-sm" onClick={() => open("exclude")}>
            <UserX className="size-4" aria-hidden="true" />
            Excluir
          </button>
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => open("include")}>
            <UserCheck className="size-4" aria-hidden="true" />
            Incluir
          </button>
        </SelectionFooter>
      )}

      {dialog?.action === "include" && (
        <IncludeParticipationDialog
          target={dialog.target}
          today={extra.today}
          lastClosedEnd={extra.lastClosedEnd}
          onClose={() => setDialog(null)}
          onDone={done}
        />
      )}
      {dialog?.action === "exclude" && (
        <ExcludeParticipationDialog target={dialog.target} onClose={() => setDialog(null)} onDone={done} />
      )}
    </PendingNavigationRoot>
  );
}
