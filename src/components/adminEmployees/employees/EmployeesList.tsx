"use client";

import { Lock, Network, Plus, TriangleAlert, Upload } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { modalSuccess } from "@/components/ui/modal/modal";
import { NO_NIP_AFTER_IMPORT } from "@/lib/adminEmployees/employeeImport";
import EmployeesImportDialog from "./EmployeesImportDialog";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import InfoTip from "@/components/ui/form/InfoTip";
import PersonAvatar from "@/components/ui/PersonAvatar";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import {
  departmentRoleLabel,
  EMPLOYEE_LIST_ROLE_OPTIONS,
  formatShortDate,
  GENDER_OPTIONS,
  type IEmployee,
  type IEmployeeFormOptions,
  type IHierarchyLevel,
} from "@/lib/adminEmployees/interface";
import { EMPLOYEES_PATH, newEmployeeHref, ORG_CHART_PATH } from "@/lib/adminEmployees/routes";
import { listHref } from "@/lib/listParams";

const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

// Cómo entra el empleado: con el usuario ligado, con su contraseña o con su NIP
function AccessCell({ employee }: { employee: IEmployee }) {
  // Sin NIP ni contraseña todavía no tiene forma de entrar (alta por carga masiva)
  const label = employee.userId ? "Usuario" : employee.hasPassword ? "Contraseña" : employee.hasNip === false ? "-" : "NIP";
  return (
    <span className="inline-flex items-center gap-1">
      {label}
      {employee.lockedUntil && (
        <span title={`Bloqueado por intentos fallidos hasta ${dateTime.format(new Date(employee.lockedUntil))}`} className="text-warning">
          <Lock className="size-3.5" aria-label="Bloqueado" />
        </span>
      )}
    </span>
  );
}

/** Filtros de la lista: Estado (Activos por defecto), Departamento, Puesto (del departamento), Sucursal (con el módulo), Sexo, Horario y Rol. */
function EmployeeFilters({ options }: { options: IEmployeeFormOptions }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const departmentId = searchParams.get("departmentId") ?? "";
  const positions = options.positions.filter((position) => !departmentId || position.departmentId === departmentId);

  // Cualquier filtro nuevo regresa a la primera página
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
    <>
      <select
        aria-label="Filtrar por estado"
        className="select select-sm w-32"
        value={searchParams.get("status") ?? ""}
        onChange={(event) => update({ status: event.target.value })}
      >
        <option value="">Activos</option>
        <option value="terminated">Baja</option>
        <option value="all">Todos</option>
      </select>
      <select
        aria-label="Filtrar por departamento"
        className="select select-sm w-44"
        value={departmentId}
        // El puesto depende del departamento: se limpia al cambiarlo
        onChange={(event) => update({ departmentId: event.target.value, positionId: "" })}
      >
        <option value="">Departamento: todos</option>
        {options.departments.map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por puesto"
        className="select select-sm w-40"
        value={searchParams.get("positionId") ?? ""}
        onChange={(event) => update({ positionId: event.target.value })}
      >
        <option value="">Puesto: todos</option>
        {positions.map((position) => (
          <option key={position.id} value={position.id}>
            {position.name}
          </option>
        ))}
      </select>
      {options.branches.length > 0 && (
        <select
          aria-label="Filtrar por sucursal"
          className="select select-sm w-40"
          value={searchParams.get("branchId") ?? ""}
          onChange={(event) => update({ branchId: event.target.value })}
        >
          <option value="">Sucursal: todas</option>
          {options.branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Filtrar por sexo"
        className="select select-sm w-32"
        value={searchParams.get("gender") ?? ""}
        onChange={(event) => update({ gender: event.target.value })}
      >
        <option value="">Sexo: todos</option>
        {GENDER_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por horario"
        className="select select-sm w-40"
        value={searchParams.get("withoutSchedule") === "true" ? "true" : ""}
        onChange={(event) => update({ withoutSchedule: event.target.value })}
      >
        <option value="">Horario: todos</option>
        <option value="true">Sin horario</option>
      </select>
      <span className="inline-flex items-center gap-1">
        <select
          aria-label="Filtrar por rol"
          className="select select-sm w-48"
          value={searchParams.get("role") ?? ""}
          onChange={(event) => update({ role: event.target.value })}
        >
          <option value="">Rol: todos</option>
          {EMPLOYEE_LIST_ROLE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <InfoTip text="Con cargo en un departamento: dirigen un departamento activo. Aprobadores: aparecen en alguna regla de aprobadores de la Configuración." />
      </span>
    </>
  );
}

/** Empleados paginados (por número). Sin eliminar: se dan de baja desde su ficha. */
export default function EmployeesList({
  employees,
  total,
  page,
  limit,
  options,
  levels,
  canCreate,
  withoutSchedule,
  scheduleHidden,
}: {
  employees: IEmployee[];
  total: number;
  page: number;
  limit: number;
  options: IEmployeeFormOptions;
  // Jerarquía de la empresa: nombre de los cargos
  levels: IHierarchyLevel[];
  canCreate: boolean;
  // Activos sin horario (dataExtra.withoutSchedule)
  withoutSchedule: number;
  // El campo Horario está oculto para el usuario (schedule llega en null)
  scheduleHidden: boolean;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [importing, setImporting] = useState(false);

  // Después de la carga: aviso con el mensaje del back y el recordatorio del NIP, y la lista se vuelve a pedir
  const imported = async (message: string) => {
    setImporting(false);
    router.refresh();
    await modalSuccess(`${message}\n\n${NO_NIP_AFTER_IMPORT}`);
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Empleados">
        <Link href={ORG_CHART_PATH} className="btn btn-sm">
          <Network className="size-4" aria-hidden="true" />
          Organigrama
        </Link>
        {canCreate && (
          <button type="button" className="btn btn-sm" onClick={() => setImporting(true)}>
            <Upload className="size-4" aria-hidden="true" />
            Carga masiva
          </button>
        )}
        {/* En el encabezado y no junto a los filtros: ahí se recorría al bajar de línea */}
        {canCreate && (
          <Link href={newEmployeeHref} className="btn btn-neutral btn-sm">
            <Plus className="size-4" aria-hidden="true" />
            Nuevo
          </Link>
        )}
      </PageTitle>
      {importing && <EmployeesImportDialog onClose={() => setImporting(false)} onImported={imported} />}
      <ListToolbar
        // Sin menú Filtros: los filtros de empleados van en sus propios selects
        filterGroups={[]}
        actions={<EmployeeFilters options={options} />}
        searchPlaceholder="Buscar por nombre, número, CURP, RFC o correo..."
      />
      {withoutSchedule > 0 && !scheduleHidden && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          <TriangleAlert className="size-4" aria-hidden="true" />
          <span>
            <strong>
              {withoutSchedule === 1 ? "1 empleado sin horario" : `${withoutSchedule} empleados sin horario`}
            </strong>
            : no generan faltas ni cuentan en prenómina, vales ni bonos hasta que se les asigne uno.{" "}
            <Link
              href={listHref(EMPLOYEES_PATH, searchParams, { withoutSchedule: "true", status: null, page: null })}
              className="link font-medium"
            >
              Ver
            </Link>
          </span>
        </div>
      )}
      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {!employees.length ? (
          <StateMessage message="No se encontraron empleados." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th className="text-right">Número</th>
                    <th>Nombre</th>
                    <th>Departamento</th>
                    <th>Puesto</th>
                    <th>Ingreso</th>
                    <th>Estado</th>
                    <th>Acceso</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((employee) => (
                    <tr key={employee.id} className="hover:bg-base-200">
                      <td className="text-right tabular-nums">{employee.employeeNumber}</td>
                      <td className="font-medium">
                        <div className="flex items-center gap-2">
                          <PersonAvatar name={employee.fullName} photoUrl={employee.photoUrl} size="xs" />
                          <Link href={listHref(EMPLOYEES_PATH, searchParams, { id: employee.id })} className="link link-hover">
                            {employee.fullName}
                          </Link>
                        </div>
                      </td>
                      <td>
                        {employee.department?.name ?? "-"}
                        {employee.departmentRole && (
                          <span className="badge badge-soft badge-primary badge-xs ml-1 whitespace-nowrap">
                            {departmentRoleLabel(employee.departmentRole, levels, employee.department?.name)}
                          </span>
                        )}
                      </td>
                      <td>{employee.position?.name ?? "-"}</td>
                      <td className="whitespace-nowrap">{formatShortDate(employee.hireDate)}</td>
                      <td>
                        <span className="inline-flex flex-wrap gap-1">
                          <EmployeeStatusBadge status={employee.status} />
                          <NoNipBadge employee={employee} />
                          {!scheduleHidden && <NoScheduleBadge employee={employee} />}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <AccessCell employee={employee} />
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
    </PendingNavigationRoot>
  );
}

/** Activo sin horario: no participa en faltas, prenómina, vales ni bonos. Sin el dato (back anterior) no se muestra. */
export function NoScheduleBadge({ employee }: { employee: IEmployee }) {
  if (employee.status !== "active" || employee.schedule !== null) return null;
  return <span className="badge badge-soft badge-warning badge-sm whitespace-nowrap">Sin horario</span>;
}

/** Dado de alta por carga masiva y todavía sin NIP: no puede entrar al sistema. Sin el dato no se muestra. */
export function NoNipBadge({ employee }: { employee: IEmployee }) {
  if (employee.hasNip !== false) return null;
  return <span className="badge badge-soft badge-warning badge-sm whitespace-nowrap">Sin NIP</span>;
}

export function EmployeeStatusBadge({ status }: { status: IEmployee["status"] }) {
  return status === "active" ? (
    <span className="badge badge-soft badge-success badge-sm">Activo</span>
  ) : (
    <span className="badge badge-soft badge-neutral badge-sm">Baja</span>
  );
}
