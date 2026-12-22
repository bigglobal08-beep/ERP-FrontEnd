"use client";

import { Plus } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import ListSearch from "@/components/ui/list/ListSearch";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import {
  assigneeName,
  DEVICE_STATUS_LABELS,
  DEVICE_STATUSES,
  DEVICE_TYPE_ICONS,
  DEVICE_TYPE_LABELS,
  DEVICE_TYPES,
  type IDevice,
} from "@/lib/adminEmployees/devices";
import { formatShortDate, type IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import { deviceHref, newDeviceHref } from "@/lib/adminEmployees/routes";
import { useUpdateParams } from "../employeeSelection";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import DeviceStatusBadge from "./DeviceStatusBadge";

function Filters({
  devices,
  options,
  withBranches,
}: {
  devices: IDevice[];
  options: IEmployeeFormOptions;
  withBranches: boolean;
}) {
  const update = useUpdateParams();
  const searchParams = useSearchParams();
  const employeeForm = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: searchParams.get("employeeId") } });
  // El empleado del filtro se conoce por las filas (tienen su asignación actual)
  const knownEmployees = [
    ...new Map(
      devices.flatMap((device) =>
        device.current?.employee ? [[device.current.employee.id, toEmployeeOption(device.current.employee)]] : [],
      ),
    ).values(),
  ];

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <ListSearch placeholder="Buscar por nombre, marca, modelo, serie, IMEI, MAC, IP o quién lo tiene..." />
      <select
        aria-label="Filtrar por tipo"
        className="select select-sm w-40"
        value={searchParams.get("type") ?? ""}
        onChange={(event) => update({ type: event.target.value })}
      >
        <option value="">Tipo: todos</option>
        {DEVICE_TYPES.map((type) => (
          <option key={type} value={type}>
            {DEVICE_TYPE_LABELS[type]}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por estado"
        className="select select-sm w-40"
        value={searchParams.get("status") ?? ""}
        onChange={(event) => update({ status: event.target.value })}
      >
        <option value="">Estado: todos</option>
        {DEVICE_STATUSES.map((status) => (
          <option key={status} value={status}>
            {DEVICE_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <select
        aria-label="Filtrar por asignación"
        className="select select-sm w-40"
        value={searchParams.get("assigned") ?? ""}
        onChange={(event) => update({ assigned: event.target.value })}
      >
        <option value="">Asignación: todos</option>
        <option value="true">Asignados</option>
        <option value="false">Sin asignar</option>
      </select>
      {/* Mismo alto que los demás filtros (input-sm) y sin el espacio del fieldset */}
      <div className="w-56 [&_.fieldset]:py-0 [&_.input]:h-8 [&_.input]:text-xs">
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
      {options.departments.length > 0 && (
        <select
          aria-label="Filtrar por departamento"
          className="select select-sm w-44"
          value={searchParams.get("departmentId") ?? ""}
          onChange={(event) => update({ departmentId: event.target.value })}
        >
          <option value="">Departamento: todos</option>
          {options.departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      )}
      {withBranches && options.branches.length > 0 && (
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
    </div>
  );
}

/** Inventario de dispositivos de TI con a quién está asignado cada uno. */
export default function DevicesList({
  devices,
  total,
  page,
  limit,
  error,
  options,
  withBranches,
  canCreate,
}: {
  devices: IDevice[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  options: IEmployeeFormOptions;
  withBranches: boolean;
  canCreate: boolean;
}) {
  return (
    <PendingNavigationRoot>
      <PageTitle title="Dispositivos">
        {canCreate && (
          <Link href={newDeviceHref} className="btn btn-neutral btn-sm">
            <Plus className="size-4" aria-hidden="true" />
            Nuevo dispositivo
          </Link>
        )}
      </PageTitle>
      <Filters devices={devices} options={options} withBranches={withBranches} />

      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !devices.length ? (
          <StateMessage message="No se encontraron dispositivos con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Tipo</th>
                    <th>Marca y modelo</th>
                    <th>Serie</th>
                    <th>Estado</th>
                    <th>Asignado a</th>
                    <th>Desde</th>
                  </tr>
                </thead>
                <tbody>
                  {devices.map((device) => (
                    <tr key={device.id} className="hover:bg-base-200">
                      <td className="font-medium">
                        <Link href={deviceHref(device.id)} className="link link-hover inline-flex items-center gap-2">
                          <DynamicIcon
                            name={DEVICE_TYPE_ICONS[device.type]}
                            className="text-base-content/60 size-4 shrink-0"
                            aria-hidden="true"
                          />
                          {device.name}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap">{DEVICE_TYPE_LABELS[device.type]}</td>
                      <td>{`${device.specs.brand} ${device.specs.model}`.trim()}</td>
                      <td className="break-all">{device.specs.serialNumber ?? "-"}</td>
                      <td>
                        <DeviceStatusBadge status={device.status} />
                      </td>
                      <td>
                        {device.current ? (
                          <span className="inline-flex flex-wrap items-center gap-1">
                            {assigneeName(device.current)}
                            {device.current.externalPerson && <span className="badge badge-ghost badge-xs">Externo</span>}
                          </span>
                        ) : (
                          <span className="text-base-content/50">Sin asignar</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap tabular-nums">
                        {device.current ? formatShortDate(device.current.assignedAt) : "-"}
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
