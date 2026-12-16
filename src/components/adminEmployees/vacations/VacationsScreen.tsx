"use client";

import { Palmtree, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { deleteVacation } from "@/app/actions/vacations-actions";
import { IncidenceStatusBadge } from "@/components/portal/PermitDetail";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import ReasonDialog from "@/components/portal/ReasonDialog";
import VacationDetail from "@/components/portal/VacationDetail";
import VacationFilters from "@/components/portal/VacationFilters";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import Pagination from "@/components/ui/list/Pagination";
import { modalError, modalSuccess } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import type { IIncidencePerson } from "@/lib/adminEmployees/permits";
import { DELETE_VACATION_TEXT, vacationWhen, type IVacation } from "@/lib/adminEmployees/vacations";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import { EmployeeVacationBalanceDialog } from "./EmployeeVacationBalance";

/** Buscador de empleado: va primero, con el alto de los demás filtros (igual que en Permisos). */
function EmployeeFilter({ knownEmployees }: { knownEmployees: Many2oneOption[] }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const employeeForm = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: searchParams.get("employeeId") } });

  return (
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
  );
}

/** Departamento (después de las fechas). */
function DepartmentFilter({ departments }: { departments: { id: string; name: string }[] }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  if (!departments.length) return null;
  return (
    <select
      aria-label="Filtrar por departamento"
      className="select select-sm w-44"
      value={searchParams.get("departmentId") ?? ""}
      onChange={(event) => update({ departmentId: event.target.value })}
    >
      <option value="">Departamento: todos</option>
      {departments.map((department) => (
        <option key={department.id} value={department.id}>
          {department.name}
        </option>
      ))}
    </select>
  );
}

/**
 * Vista de RH: lista con filtros, detalle de solo lectura (RH firma desde su portal), saldo de cada empleado con
 * ajustes (create) y eliminar con motivo (delete).
 */
export default function VacationsScreen({
  vacations,
  total,
  page,
  limit,
  error,
  departments,
  timeZone,
  canCreate,
  canDelete,
}: {
  vacations: IVacation[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  departments: { id: string; name: string }[];
  timeZone: string;
  canCreate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [removed, setRemoved] = useState<string[]>([]);
  const [open, setOpen] = useState<IVacation | null>(null);
  const [deleting, setDeleting] = useState<IVacation | null>(null);
  // El saldo se abre fuera de la tabla: dentro del renglón, sus clics abrirían también el detalle
  const [balanceOf, setBalanceOf] = useState<IIncidencePerson | null>(null);
  const rows = vacations.filter((vacation) => !removed.includes(vacation.id));
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(vacations.map((vacation) => [vacation.employee.id, toEmployeeOption(vacation.employee)])).values()];

  return (
    <PendingNavigationRoot>
      <PageTitle title="Vacaciones" />
      <VacationFilters leading={<EmployeeFilter knownEmployees={knownEmployees} />}>
        <DepartmentFilter departments={departments} />
      </VacationFilters>

      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No hay vacaciones con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Departamento</th>
                    <th>Fechas</th>
                    <th className="text-right">Días</th>
                    <th className="text-right">Adelantados</th>
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((vacation) => (
                    <tr key={vacation.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpen(vacation)}>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => setOpen(vacation)}>
                          #{vacation.employee.employeeNumber} {vacation.employee.name}
                        </button>
                      </td>
                      <td>{vacation.department?.name ?? "—"}</td>
                      <td className="whitespace-nowrap">{vacationWhen(vacation)}</td>
                      <td className="text-right tabular-nums">{vacation.days}</td>
                      <td className="text-right tabular-nums">{vacation.advanceDays || "—"}</td>
                      <td>
                        <span className="inline-flex flex-wrap gap-1">
                          <IncidenceStatusBadge status={vacation.status} />
                          {vacation.enjoymentPending && (
                            <span className="badge badge-soft badge-neutral badge-sm whitespace-nowrap">Sin confirmar</span>
                          )}
                        </span>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={(event) => {
                              event.stopPropagation();
                              setBalanceOf(vacation.employee);
                            }}
                          >
                            <Palmtree className="size-3.5" aria-hidden="true" />
                            Saldo
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs text-error"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleting(vacation);
                              }}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Eliminar
                            </button>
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
        <VacationDetail
          key={open.id}
          vacation={open}
          timeZone={timeZone}
          own={false}
          onClose={() => setOpen(null)}
          actions={
            <>
              <button type="button" className="btn btn-sm" onClick={() => setBalanceOf(open.employee)}>
                <Palmtree className="size-4" aria-hidden="true" />
                Saldo
              </button>
              {canDelete && (
                <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setDeleting(open)}>
                  <Trash2 className="size-4" aria-hidden="true" />
                  Eliminar
                </button>
              )}
            </>
          }
        />
      )}
      {balanceOf && (
        <EmployeeVacationBalanceDialog
          employeeId={balanceOf.id}
          employeeName={`#${balanceOf.employeeNumber} ${balanceOf.name}`}
          canCreate={canCreate}
          canDelete={canDelete}
          onClose={() => setBalanceOf(null)}
        />
      )}
      {deleting && (
        <ReasonDialog<{ id: string }>
          title={`Eliminar vacaciones · #${deleting.employee.employeeNumber} ${deleting.employee.name}`}
          required
          submitLabel="Eliminar"
          loading="Eliminando vacaciones..."
          onConfirm={(reason) => deleteVacation(deleting.id, reason)}
          onSuccess={(res) => {
            setRemoved((list) => [...list, deleting.id]);
            if (open?.id === deleting.id) setOpen(null);
            void modalSuccess(res.message);
          }}
          onFailure={async (res) => {
            await modalError(res.message);
            if (res.status === 403 || res.status === 404 || res.status === 409) router.refresh();
          }}
          onClose={() => setDeleting(null)}
        >
          <p className="mb-2 text-sm">
            {vacationWhen(deleting)}. {DELETE_VACATION_TEXT}
          </p>
        </ReasonDialog>
      )}
    </PendingNavigationRoot>
  );
}
