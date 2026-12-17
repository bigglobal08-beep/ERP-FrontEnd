"use client";

import { Plus, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import {
  DISABILITY_CATEGORY_LABELS,
  DISABILITY_STATUS,
  type IDisability,
} from "@/lib/adminEmployees/disabilities";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { disabilityHref } from "@/lib/adminEmployees/routes";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import { RegisterDisabilityDialog } from "./DisabilityForms";
import { DisabilityStatusBadge } from "./DisabilityStatusBadge";

/** Búsqueda por folio: va primero; busca 400 ms después de la última tecla (o con Enter). */
function FolioSearch() {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const current = searchParams.get("folio") ?? "";
  const [text, setText] = useState(current);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const search = (value: string) => {
    const folio = value.trim().toUpperCase().slice(0, 30);
    if (folio !== current) update({ folio });
  };

  return (
    <label className="input input-sm w-48">
      <Search className="size-4 opacity-50" aria-hidden="true" />
      <input
        type="search"
        aria-label="Buscar por folio"
        placeholder="Folio"
        className="uppercase"
        value={text}
        maxLength={30}
        onChange={(event) => {
          setText(event.target.value);
          if (timer.current) clearTimeout(timer.current);
          const value = event.target.value;
          timer.current = setTimeout(() => search(value), 400);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          if (timer.current) clearTimeout(timer.current);
          search(text);
        }}
      />
    </label>
  );
}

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

/** Folio, empleado, fechas (las que tienen algún día en el rango), departamento, estado y ramo. */
function Filters({ knownEmployees, departments }: { knownEmployees: Many2oneOption[]; departments: { id: string; name: string }[] }) {
  const searchParams = useSearchParams();
  const update = usePermitFilterUpdate();
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";
  const select = (key: string, label: string, options: { value: string; label: string }[], width: string) => (
    <select
      aria-label={`Filtrar por ${label.toLowerCase()}`}
      className={`select select-sm ${width}`}
      value={searchParams.get(key) ?? ""}
      onChange={(event) => update({ [key]: event.target.value })}
    >
      <option value="">{label}: todos</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      <FolioSearch />
      <EmployeeFilter knownEmployees={knownEmployees} />
      <label className="flex flex-col gap-1 text-xs">
        Desde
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
        Object.entries(DISABILITY_STATUS).map(([value, { label }]) => ({ value, label })),
        "w-48",
      )}
      {select(
        "category",
        "Ramo",
        Object.entries(DISABILITY_CATEGORY_LABELS).map(([value, label]) => ({ value, label })),
        "w-44",
      )}
    </div>
  );
}

/** Lista de RH con filtros. Al dar clic en un renglón abre su detalle (?id=). */
export default function DisabilitiesScreen({
  disabilities,
  total,
  page,
  limit,
  error,
  departments,
  canCreate,
}: {
  disabilities: IDisability[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  departments: { id: string; name: string }[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const [registering, setRegistering] = useState(false);
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(disabilities.map((item) => [item.employee.id, toEmployeeOption(item.employee)])).values()];
  const openItem = (id: string) => router.push(disabilityHref(id));

  return (
    <PendingNavigationRoot>
      <PageTitle title="Incapacidades">
        {canCreate && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setRegistering(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Registrar incapacidad
          </button>
        )}
      </PageTitle>
      <Filters knownEmployees={knownEmployees} departments={departments} />

      <PendingSwap skeleton={<TableSkeleton columns={10} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !disabilities.length ? (
          <StateMessage message="No hay incapacidades con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Empleado</th>
                    <th>Departamento</th>
                    <th>Ramo</th>
                    <th>Del</th>
                    <th>Al</th>
                    <th className="text-right">Días</th>
                    <th className="text-right">Hojas</th>
                    <th>Estado</th>
                    <th>Alta</th>
                  </tr>
                </thead>
                <tbody>
                  {disabilities.map((item) => (
                    <tr key={item.id} className="hover:bg-base-200 cursor-pointer" onClick={() => openItem(item.id)}>
                      <td className="tabular-nums">{item.employee.employeeNumber}</td>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => openItem(item.id)}>
                          {item.employee.name}
                        </button>
                      </td>
                      <td>{item.department?.name ?? "—"}</td>
                      <td className="whitespace-nowrap">{DISABILITY_CATEGORY_LABELS[item.category]}</td>
                      <td className="whitespace-nowrap">{formatShortDate(item.from)}</td>
                      <td className="whitespace-nowrap">{formatShortDate(item.to)}</td>
                      <td className="text-right tabular-nums">{item.days}</td>
                      <td className="text-right tabular-nums">{item.sheets.length}</td>
                      <td>
                        <DisabilityStatusBadge status={item.status} />
                      </td>
                      <td className="whitespace-nowrap">{item.discharge ? formatShortDate(item.discharge.date) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {registering && <RegisterDisabilityDialog onClose={() => setRegistering(false)} onCreated={(disability) => openItem(disability.id)} />}
    </PendingNavigationRoot>
  );
}
