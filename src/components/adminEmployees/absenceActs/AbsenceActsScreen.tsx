"use client";

import { FilePlus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  ABSENCE_ACT_RESULT_LABELS,
  ABSENCE_ACT_STATUS,
  signaturesText,
  type IAbsenceAct,
} from "@/lib/adminEmployees/absenceActs";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { absenceActHref } from "@/lib/adminEmployees/routes";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import { RaiseActDialog } from "./ActDialogs";
import { ActStatusBadge } from "./ActParts";

/** Empleado (primero), día de la falta, departamento, estado y resultado. */
function Filters({ knownEmployees, departments }: { knownEmployees: Many2oneOption[]; departments: { id: string; name: string }[] }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const employeeForm = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: searchParams.get("employeeId") } });
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const select = (key: string, label: string, options: { value: string; label: string }[], width: string) => (
    <select
      aria-label={`Filtrar por ${label.toLowerCase()}`}
      className={`select select-sm ${width}`}
      value={searchParams.get(key) ?? ""}
      onChange={(event) => update({ [key]: event.target.value })}
    >
      <option value="">
        {label}: todos
      </option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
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
        Falta desde
        <input type="date" className="input input-sm w-40" value={from} max={to || undefined} onChange={(event) => update({ from: event.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-xs">
        Hasta
        <input type="date" className="input input-sm w-40" value={to} min={from || undefined} onChange={(event) => update({ to: event.target.value })} />
      </label>
      {departments.length > 0 &&
        select(
          "departmentId",
          "Departamento",
          departments.map((department) => ({ value: department.id, label: department.name })),
          "w-44",
        )}
      {select(
        "status",
        "Estado",
        Object.entries(ABSENCE_ACT_STATUS).map(([value, { label }]) => ({ value, label })),
        "w-48",
      )}
      {select(
        "result",
        "Resultado",
        Object.entries(ABSENCE_ACT_RESULT_LABELS).map(([value, label]) => ({ value, label })),
        "w-44",
      )}
    </div>
  );
}

/** Lista de RH. Al dar clic en un renglón abre el detalle; "Levantar acta" con create. */
export default function AbsenceActsScreen({
  acts,
  total,
  page,
  limit,
  error,
  departments,
  canCreate,
  witnesses,
  today,
  timeZone,
}: {
  acts: IAbsenceAct[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  departments: { id: string; name: string }[];
  canCreate: boolean;
  witnesses: number | null;
  today: string;
  timeZone: string;
}) {
  const router = useRouter();
  const [raising, setRaising] = useState(false);
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(acts.map((act) => [act.employee.id, toEmployeeOption(act.employee)])).values()];
  const openAct = (id: string) => router.push(absenceActHref(id));

  return (
    <PendingNavigationRoot>
      <PageTitle title="Actas de inasistencia">
        {canCreate && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setRaising(true)}>
            <FilePlus className="size-4" aria-hidden="true" />
            Levantar acta
          </button>
        )}
      </PageTitle>
      <Filters knownEmployees={knownEmployees} departments={departments} />

      <PendingSwap skeleton={<TableSkeleton columns={8} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !acts.length ? (
          <StateMessage message="No hay actas con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Empleado</th>
                    <th>Departamento</th>
                    <th>Día de la falta</th>
                    <th>Firmas</th>
                    <th>Estado</th>
                    <th>Resultado</th>
                    <th>Vence la audiencia</th>
                  </tr>
                </thead>
                <tbody>
                  {acts.map((act) => (
                    <tr key={act.id} className="hover:bg-base-200 cursor-pointer" onClick={() => openAct(act.id)}>
                      <td className="tabular-nums">{act.employee.employeeNumber}</td>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => openAct(act.id)}>
                          {act.employeeName}
                        </button>
                      </td>
                      <td>{act.department?.name ?? "—"}</td>
                      <td className="whitespace-nowrap">{formatShortDate(act.absenceDate)}</td>
                      <td className="whitespace-nowrap tabular-nums">{signaturesText(act)}</td>
                      <td>
                        <ActStatusBadge status={act.status} />
                      </td>
                      <td>{act.determination ? ABSENCE_ACT_RESULT_LABELS[act.determination.result] : "—"}</td>
                      <td className="whitespace-nowrap">
                        {act.status === "hearing" && act.hearingEndsAt ? formatDateTimeIn(act.hearingEndsAt, timeZone) : "—"}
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

      {raising && (
        <RaiseActDialog witnesses={witnesses} today={today} onClose={() => setRaising(false)} onCreated={(act) => openAct(act.id)} />
      )}
    </PendingNavigationRoot>
  );
}
