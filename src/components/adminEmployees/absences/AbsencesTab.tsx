"use client";

import { FilePlus } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import Pagination from "@/components/ui/list/Pagination";
import { PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import {
  ABSENCE_JUSTIFIED_FILTERS,
  ABSENCE_STATUS_FILTERS,
  shiftText,
  type AbsenceJustifiedFilter,
  type AbsenceStatusFilter,
  type IAbsence,
} from "@/lib/adminEmployees/absences";
import { businessWeekday, formatShortDate, type IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { RaiseActDialog } from "../absenceActs/ActDialogs";
import { AbsenceActChip, canRaiseAct } from "../absenceActs/AbsenceActChip";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import { PenaltyChip } from "../penalties/PenaltyParts";
import AbsenceDetail, {
  AbsenceActionButtons,
  AbsenceActionDialog,
  absenceActions,
  AbsenceKindBadge,
  blockedAbsenceActions,
  PeriodClosedLock,
  type AbsenceActionKind,
} from "./AbsenceDetail";

type Filters = Pick<IEmployeeFormOptions, "departments" | "branches">;

/** Empleado, rango de fechas, departamento, sucursal, estado y justificación. Cualquier cambio regresa a la página 1. */
function AbsenceFilters({
  filters,
  range,
  status,
  justified,
  knownEmployees,
}: {
  filters: Filters;
  range: { from: string; to: string };
  status: AbsenceStatusFilter;
  justified: AbsenceJustifiedFilter;
  knownEmployees: Many2oneOption[];
}) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const employeeForm = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: searchParams.get("employeeId") } });

  const update = (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      {/* Buscador de empleado: primero, con el alto de los demás filtros (input-sm) y sin el espacio del fieldset */}
      <div className="w-60 [&_.fieldset]:py-0 [&_.input]:h-8 [&_.input]:text-xs">
        <FormProvider {...employeeForm}>
          <FieldMany2one<{ employeeId: string | null }>
            name="employeeId"
            options={knownEmployees}
            loadOptions={searchEmployeeOptions}
            allowClear
            placeholder="Empleado: todos"
            onChange={(value) => update({ employeeId: value ?? "" })}
          />
        </FormProvider>
      </div>
      <label className="flex flex-col gap-1 text-xs">
        Desde
        <input
          type="date"
          className="input input-sm w-40"
          value={range.from}
          max={range.to || undefined}
          onChange={(event) => update({ from: event.target.value, to: range.to })}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Hasta
        <input
          type="date"
          className="input input-sm w-40"
          value={range.to}
          min={range.from || undefined}
          onChange={(event) => update({ from: range.from, to: event.target.value })}
        />
      </label>
      {filters.departments.length > 0 && (
        <select
          aria-label="Filtrar por departamento"
          className="select select-sm w-44"
          value={searchParams.get("departmentId") ?? ""}
          onChange={(event) => update({ departmentId: event.target.value })}
        >
          <option value="">Departamento: todos</option>
          {filters.departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      )}
      {filters.branches.length > 0 && (
        <select
          aria-label="Filtrar por sucursal"
          className="select select-sm w-40"
          value={searchParams.get("branchId") ?? ""}
          onChange={(event) => update({ branchId: event.target.value })}
        >
          <option value="">Sucursal: todas</option>
          {filters.branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Filtrar por estado"
        className="select select-sm w-36"
        value={status}
        // "Activas" es el de por defecto: no va en la URL
        onChange={(event) => update({ status: event.target.value === "active" ? "" : event.target.value })}
      >
        {ABSENCE_STATUS_FILTERS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por justificación"
        className="select select-sm w-44"
        value={justified}
        onChange={(event) => update({ justified: event.target.value })}
      >
        {ABSENCE_JUSTIFIED_FILTERS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Un renglón por falta. Al abrirlo, el detalle con el historial y las acciones. */
export default function AbsencesTab({
  absences,
  total,
  page,
  limit,
  range,
  status,
  justified,
  error,
  filters,
  timeZone,
  canJustify,
  canCancel,
  acts,
  canReadPenalties = false,
}: {
  absences: IAbsence[];
  total: number;
  page: number;
  limit: number;
  range: { from: string; to: string };
  status: AbsenceStatusFilter;
  justified: AbsenceJustifiedFilter;
  error: string | null;
  filters: Filters;
  timeZone: string;
  canJustify: boolean;
  canCancel: boolean;
  // Actas de inasistencia: ver (el chip lleva al acta) y levantar; testigos que pide la configuración y hoy
  acts: { canRead: boolean; canCreate: boolean; witnesses: number | null; today: string };
  // Penalizaciones: el chip "Penalizada" lleva a la penalización
  canReadPenalties?: boolean;
}) {
  // Lo que respondió el back en cada acción reemplaza el renglón (gana la versión más reciente)
  const [updated, setUpdated] = useState<Record<string, IAbsence>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [action, setAction] = useState<{ absence: IAbsence; kind: AbsenceActionKind } | null>(null);
  const [raising, setRaising] = useState<IAbsence | null>(null);

  const latest = (absence: IAbsence) => {
    const local = updated[absence.id];
    return local && local.updatedAt >= absence.updatedAt ? local : absence;
  };
  const rows = absences.map(latest);
  const open = openId ? (rows.find((row) => row.id === openId) ?? updated[openId] ?? null) : null;
  const actionsOf = (absence: IAbsence) => absenceActions(absence, canJustify, canCancel);
  const withActions = canJustify || canCancel || acts.canCreate;
  const raiseButton = (absence: IAbsence, size: "btn-xs" | "btn-sm") =>
    acts.canCreate && canRaiseAct(absence) ? (
      <button
        type="button"
        className={`btn btn-ghost ${size}`}
        onClick={(event) => {
          event.stopPropagation();
          setRaising(absence);
        }}
      >
        <FilePlus className="size-3.5" aria-hidden="true" />
        Levantar acta
      </button>
    ) : null;
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(absences.map((absence) => [absence.employee.id, toEmployeeOption(absence.employee)])).values()];

  return (
    <section>
      <AbsenceFilters filters={filters} range={range} status={status} justified={justified} knownEmployees={knownEmployees} />

      <PendingSwap skeleton={<TableSkeleton columns={6} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No hay faltas en estas fechas." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Empleado</th>
                    <th>Horario</th>
                    <th>Tipo</th>
                    <th>Clave</th>
                    {/* Siempre va: aunque no haya acciones, muestra el candado de prenómina cerrada */}
                    <th className="text-right">{withActions ? "Acciones" : ""}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((absence) => (
                    <tr key={absence.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpenId(absence.id)}>
                      <td className="whitespace-nowrap">
                        {formatShortDate(absence.date)}
                        <span className="text-base-content/60 block text-xs capitalize">{businessWeekday(absence.date)}</span>
                      </td>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => setOpenId(absence.id)}>
                          #{absence.employee.employeeNumber} {absence.employee.name}
                        </button>
                      </td>
                      <td className="whitespace-nowrap tabular-nums">{shiftText(absence.shiftDay)}</td>
                      <td>
                        <span className="flex flex-col items-start gap-1">
                          <AbsenceKindBadge absence={absence} />
                          {absence.act && <AbsenceActChip act={absence.act} canOpen={acts.canRead} />}
                          {absence.penalty && <PenaltyChip penalty={absence.penalty} canOpen={canReadPenalties} />}
                        </span>
                      </td>
                      <td className="font-mono text-xs">{absence.status === "cancelled" ? "" : absence.prepayrollCode}</td>
                      <td>
                        <div className="flex justify-end gap-1">
                          {absence.periodClosed ? (
                            <PeriodClosedLock />
                          ) : (
                            <>
                              {raiseButton(absence, "btn-xs")}
                              <AbsenceActionButtons
                                actions={actionsOf(absence)}
                                blocked={blockedAbsenceActions(absence)}
                                onAction={(kind) => setAction({ absence, kind })}
                              />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {open && (
        <AbsenceDetail
          key={open.id}
          absence={open}
          timeZone={timeZone}
          actions={actionsOf(open)}
          onAction={(kind) => setAction({ absence: open, kind })}
          onClose={() => setOpenId(null)}
          extra={
            open.act || open.penalty || raiseButton(open, "btn-sm") ? (
              <div className="flex flex-wrap items-center gap-2">
                {open.act && <AbsenceActChip act={open.act} canOpen={acts.canRead} />}
                {open.penalty && <PenaltyChip penalty={open.penalty} canOpen={canReadPenalties} />}
                {raiseButton(open, "btn-sm")}
              </div>
            ) : null
          }
        />
      )}
      {raising && (
        <RaiseActDialog
          absence={raising}
          witnesses={acts.witnesses}
          today={acts.today}
          onClose={() => setRaising(null)}
          // El renglón muestra el chip del acta nueva
          onCreated={(act) => setUpdated((current) => ({ ...current, [raising.id]: { ...raising, act: { id: act.id, status: act.status } } }))}
        />
      )}
      {action && (
        <AbsenceActionDialog
          absence={action.absence}
          kind={action.kind}
          onClose={() => setAction(null)}
          onDone={(saved) => setUpdated((current) => ({ ...current, [saved.id]: saved }))}
        />
      )}
    </section>
  );
}
