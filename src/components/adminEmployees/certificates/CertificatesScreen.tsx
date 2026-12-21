"use client";

import { FilePlus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { usePermitFilterUpdate } from "@/components/portal/PermitFilters";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import Pagination from "@/components/ui/list/Pagination";
import { modalSuccess } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import {
  CERTIFICATE_SANCTION_LABELS,
  CERTIFICATE_STATUS_FILTERS,
  certificateSignaturesText,
  sanctionText,
  type ICertificate,
} from "@/lib/adminEmployees/certificates";
import { formatShortDate, type IEmployeeSettingsSections } from "@/lib/adminEmployees/interface";
import { certificateHref } from "@/lib/adminEmployees/routes";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import { CertificateStatusBadge } from "./CertificateParts";
import CreateCertificateDialog from "./CreateCertificateDialog";

/** Empleado (primero), fecha de los hechos, departamento, sanción y estado. */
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
        Hechos desde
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
        "sanction",
        "Sanción",
        Object.entries(CERTIFICATE_SANCTION_LABELS).map(([value, label]) => ({ value, label })),
        "w-40",
      )}
      {select("status", "Estado", CERTIFICATE_STATUS_FILTERS, "w-48")}
    </div>
  );
}

/** Lista de RH. Al dar clic en un renglón abre el detalle; "Nueva constancia" con create. */
export default function CertificatesScreen({
  certificates,
  total,
  page,
  limit,
  error,
  departments,
  canCreate,
  config,
  today,
  timeZone,
}: {
  certificates: ICertificate[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  departments: { id: string; name: string }[];
  canCreate: boolean;
  config: IEmployeeSettingsSections["certificates"] | null;
  today: string;
  timeZone: string;
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  // Para mostrar el nombre del empleado filtrado
  const knownEmployees = [...new Map(certificates.map((item) => [item.employee.id, toEmployeeOption(item.employee)])).values()];
  const open = (id: string) => router.push(certificateHref(id));

  return (
    <PendingNavigationRoot>
      <PageTitle title="Constancias">
        {canCreate && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setCreating(true)}>
            <FilePlus className="size-4" aria-hidden="true" />
            Nueva constancia
          </button>
        )}
      </PageTitle>
      <Filters knownEmployees={knownEmployees} departments={departments} />

      <PendingSwap skeleton={<TableSkeleton columns={9} rows={8} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !certificates.length ? (
          <StateMessage message="No hay constancias con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Empleado</th>
                    <th>Departamento</th>
                    <th>Fecha de los hechos</th>
                    <th>Artículo</th>
                    <th>Sanción</th>
                    <th>Firmas</th>
                    <th>Estado</th>
                    <th>Creada</th>
                  </tr>
                </thead>
                <tbody>
                  {certificates.map((certificate) => (
                    <tr key={certificate.id} className="hover:bg-base-200 cursor-pointer" onClick={() => open(certificate.id)}>
                      <td className="tabular-nums">{certificate.employee.employeeNumber}</td>
                      <td>
                        <button type="button" className="link link-hover text-left font-medium" onClick={() => open(certificate.id)}>
                          {certificate.employeeName}
                        </button>
                      </td>
                      <td>{certificate.department?.name ?? "—"}</td>
                      <td className="whitespace-nowrap">{formatShortDate(certificate.eventDate)}</td>
                      <td className="min-w-32 text-sm">{certificate.article || "—"}</td>
                      <td className="min-w-40 text-sm">{sanctionText(certificate.sanction)}</td>
                      <td className="whitespace-nowrap tabular-nums">{certificateSignaturesText(certificate)}</td>
                      <td>
                        <CertificateStatusBadge status={certificate.status} requireSignatures={certificate.requireSignatures} />
                      </td>
                      <td className="whitespace-nowrap">{formatDateTimeIn(certificate.createdAt, timeZone)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>

      {creating && (
        <CreateCertificateDialog
          config={config}
          today={today}
          onClose={() => setCreating(false)}
          onCreated={async (certificate) => {
            await modalSuccess("Constancia creada");
            open(certificate.id);
          }}
        />
      )}
    </PendingNavigationRoot>
  );
}
