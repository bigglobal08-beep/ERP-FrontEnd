"use client";

import { Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { deletePermit } from "@/app/actions/permits-actions";
import PermitDetail, { IncidenceStatusBadge, PermitTypeCell } from "@/components/portal/PermitDetail";
import PermitFilters, { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import ReasonDialog from "@/components/portal/ReasonDialog";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import Pagination from "@/components/ui/list/Pagination";
import { modalError } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import {
  DELETE_AUTHORIZED_TEXT,
  pendingSlot,
  permitDuration,
  permitWhen,
  signersText,
  type IPermit,
} from "@/lib/adminEmployees/permits";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";

/**
 * Buscador de empleado: va primero. Sin el espacio del fieldset y con el alto de los demás filtros (input-sm), para
 * que quede alineado con ellos.
 */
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

/** Casilla que falta firmar y quién puede firmarla. */
function PendingCell({ permit }: { permit: IPermit }) {
  const slot = pendingSlot(permit.signatures);
  if (!slot) return <span className="text-base-content/50">—</span>;
  return (
    <>
      <span className="text-sm">{slot.label}</span>
      {slot.signers.length > 0 && <span className="text-base-content/60 block text-xs break-words">{signersText(slot)}</span>}
    </>
  );
}

/** Vista de RH: lista con filtros, detalle con firmas e historial, y eliminar con motivo (permiso delete). */
export default function PermitsScreen({
  permits,
  total,
  page,
  limit,
  error,
  types,
  departments,
  timeZone,
  canDelete,
}: {
  permits: IPermit[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  types: { id: string; name: string }[];
  departments: { id: string; name: string }[];
  timeZone: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [removed, setRemoved] = useState<string[]>([]);
  const [open, setOpen] = useState<IPermit | null>(null);
  const [deleting, setDeleting] = useState<IPermit | null>(null);
  const rows = permits.filter((permit) => !removed.includes(permit.id));
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(permits.map((permit) => [permit.employee.id, toEmployeeOption(permit.employee)])).values()];

  return (
    <PendingNavigationRoot>
      <PageTitle title="Permisos" />
      <PermitFilters types={types} leading={<EmployeeFilter knownEmployees={knownEmployees} />}>
        <DepartmentFilter departments={departments} />
      </PermitFilters>

      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No hay permisos con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Departamento</th>
                    <th>Tipo</th>
                    <th>Cuándo</th>
                    <th>Duración</th>
                    <th>Estado</th>
                    <th>Falta firmar</th>
                    {canDelete && <th className="text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((permit) => (
                    <tr key={permit.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpen(permit)}>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => setOpen(permit)}>
                          #{permit.employee.employeeNumber} {permit.employee.name}
                        </button>
                      </td>
                      <td>{permit.department?.name ?? "—"}</td>
                      <td>
                        <PermitTypeCell type={permit.type} />
                      </td>
                      <td className="whitespace-nowrap">{permitWhen(permit)}</td>
                      <td className="whitespace-nowrap">{permitDuration(permit)}</td>
                      <td>
                        <IncidenceStatusBadge status={permit.status} />
                      </td>
                      <td>
                        <PendingCell permit={permit} />
                      </td>
                      {canDelete && (
                        <td>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs text-error"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleting(permit);
                              }}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Eliminar
                            </button>
                          </div>
                        </td>
                      )}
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
        <PermitDetail
          key={open.id}
          permit={open}
          timeZone={timeZone}
          onClose={() => setOpen(null)}
          actions={
            canDelete ? (
              <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setDeleting(open)}>
                <Trash2 className="size-4" aria-hidden="true" />
                Eliminar
              </button>
            ) : undefined
          }
        />
      )}
      {deleting && (
        <ReasonDialog<{ id: string }>
          title={`Eliminar permiso · #${deleting.employee.employeeNumber} ${deleting.employee.name}`}
          required
          submitLabel="Eliminar"
          loading="Eliminando permiso..."
          onConfirm={(reason) => deletePermit(deleting.id, reason)}
          onSuccess={(res) => {
            toast.success(res.message);
            setRemoved((list) => [...list, deleting.id]);
            if (open?.id === deleting.id) setOpen(null);
          }}
          onFailure={async (res) => {
            await modalError(res.message);
            if (res.status === 403 || res.status === 404 || res.status === 409) router.refresh();
          }}
          onClose={() => setDeleting(null)}
        >
          <p className="mb-2 text-sm">
            {deleting.type.name} · {permitWhen(deleting)}. {DELETE_AUTHORIZED_TEXT}
          </p>
        </ReasonDialog>
      )}
    </PendingNavigationRoot>
  );
}
