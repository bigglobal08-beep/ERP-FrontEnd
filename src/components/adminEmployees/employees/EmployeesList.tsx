"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate, type IEmployee, type IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { EMPLOYEES_PATH, newEmployeeHref } from "@/lib/adminEmployees/routes";
import { listHref } from "@/lib/listParams";

const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" });

// Cómo entra el empleado: con el usuario ligado, con su contraseña o con su NIP
function AccessCell({ employee }: { employee: IEmployee }) {
  const label = employee.userId ? "Usuario" : employee.hasPassword ? "Contraseña" : "NIP";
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

/** Filtros de la lista: Estado (Activos por defecto), Departamento, Puesto (del departamento) y Sucursal (con el módulo). */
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
  canCreate,
}: {
  employees: IEmployee[];
  total: number;
  page: number;
  limit: number;
  options: IEmployeeFormOptions;
  canCreate: boolean;
}) {
  const searchParams = useSearchParams();

  return (
    <PendingNavigationRoot>
      <PageTitle title="Empleados" />
      <ListToolbar
        createLabel="Nuevo"
        createHref={canCreate ? newEmployeeHref : undefined}
        // Sin menú Filtros: los filtros de empleados van en sus propios selects
        filterGroups={[]}
        actions={<EmployeeFilters options={options} />}
        searchPlaceholder="Buscar por nombre, número, CURP, RFC o correo..."
      />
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
                        <Link href={listHref(EMPLOYEES_PATH, searchParams, { id: employee.id })} className="link link-hover">
                          {employee.fullName}
                        </Link>
                      </td>
                      <td>{employee.department?.name ?? "-"}</td>
                      <td>{employee.position?.name ?? "-"}</td>
                      <td className="whitespace-nowrap">{formatShortDate(employee.hireDate)}</td>
                      <td>
                        <EmployeeStatusBadge status={employee.status} />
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

export function EmployeeStatusBadge({ status }: { status: IEmployee["status"] }) {
  return status === "active" ? (
    <span className="badge badge-soft badge-success badge-sm">Activo</span>
  ) : (
    <span className="badge badge-soft badge-neutral badge-sm">Baja</span>
  );
}
