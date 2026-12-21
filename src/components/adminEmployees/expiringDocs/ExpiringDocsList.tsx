"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { downloadXlsx } from "@/components/ui/downloadXlsx";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  EXPIRING_DOCS_FILTERS,
  expiringDocBadge,
  noticeDaysLabel,
  type ExpiringDocStatus,
  type IExpiringDoc,
  type IExpiringDocsSummary,
} from "@/lib/adminEmployees/records";
import { employeeDocsHref, EXPIRING_DOCS_EXCEL_HREF } from "@/lib/adminEmployees/routes";

type Option = { id: string; name: string };

const CARDS: { status: ExpiringDocStatus; label: string; tone: string; active: string }[] = [
  { status: "expired", label: "Vencidos", tone: "text-error", active: "border-error bg-error/10" },
  { status: "expiring", label: "Por vencer", tone: "text-warning", active: "border-warning bg-warning/10" },
  { status: "noExpiry", label: "Sin fecha", tone: "text-base-content/60", active: "border-base-content/40 bg-base-200" },
];

/** Cambia filtros de la URL; cualquiera regresa a la primera página. */
function useUpdateFilters() {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };
}

/** Tres tarjetas con el resumen: al hacer clic filtran por su estado; otro clic quita el filtro. */
function SummaryCards({ summary, status }: { summary: IExpiringDocsSummary; status: ExpiringDocStatus | null }) {
  const update = useUpdateFilters();
  return (
    <div className="mb-3 grid grid-cols-3 gap-2 sm:max-w-xl">
      {CARDS.map((card) => {
        const selected = status === card.status;
        return (
          <button
            key={card.status}
            type="button"
            aria-pressed={selected}
            className={`rounded-box border p-3 text-left transition-colors ${selected ? card.active : "border-base-300 hover:bg-base-200"}`}
            onClick={() => update({ status: selected ? "" : card.status })}
          >
            <span className={`block text-2xl font-semibold tabular-nums ${card.tone}`}>{summary[card.status]}</span>
            <span className="text-base-content/70 text-sm">{card.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Departamento y Sucursal (solo si la empresa tiene Sucursales). */
function Filters({ departments, branches }: { departments: Option[]; branches: Option[] }) {
  const update = useUpdateFilters();
  const searchParams = useSearchParams();
  return (
    <>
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
      {branches.length > 0 && (
        <select
          aria-label="Filtrar por sucursal"
          className="select select-sm w-40"
          value={searchParams.get("branchId") ?? ""}
          onChange={(event) => update({ branchId: event.target.value })}
        >
          <option value="">Sucursal: todas</option>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}
    </>
  );
}

/** Documentos vencidos, por vencer o sin fecha de los empleados activos de toda la empresa, con Excel. */
export default function ExpiringDocsList({
  docs,
  total,
  page,
  limit,
  summary,
  status,
  departments,
  branches,
  timeZone,
}: {
  docs: IExpiringDoc[];
  total: number;
  page: number;
  limit: number;
  summary: IExpiringDocsSummary;
  status: ExpiringDocStatus | null;
  departments: Option[];
  // Vacío si la empresa no tiene Sucursales
  branches: Option[];
  // Zona de la empresa para las fechas de "Subió" y "Último aviso"
  timeZone: string;
}) {
  const searchParams = useSearchParams();
  const dayMonth = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "2-digit", timeZone });
  const fullDate = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "2-digit", year: "numeric", timeZone });

  // Mismos filtros de la lista, sin page ni limit
  const download = () => {
    const query = new URLSearchParams();
    for (const key of EXPIRING_DOCS_FILTERS) {
      const value = searchParams.get(key);
      if (value) query.set(key, value);
    }
    const href = query.size ? `${EXPIRING_DOCS_EXCEL_HREF}?${query.toString()}` : EXPIRING_DOCS_EXCEL_HREF;
    void downloadXlsx(href, "documentos-por-vencer.xlsx");
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Documentos por vencer">
        <button type="button" className="btn btn-sm" onClick={download}>
          <Download className="size-4" aria-hidden="true" />
          Descargar Excel
        </button>
      </PageTitle>
      <SummaryCards summary={summary} status={status} />
      <ListToolbar
        filterGroups={[]}
        actions={<Filters departments={departments} branches={branches} />}
        searchPlaceholder="Buscar por nombre o número..."
      />
      <PendingSwap skeleton={<TableSkeleton columns={7} rows={8} />}>
        {!docs.length ? (
          <StateMessage message="No hay documentos vencidos ni por vencer" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Empleado</th>
                    <th>Documento</th>
                    <th>Vence</th>
                    <th>Estado</th>
                    <th>Subió</th>
                    <th>Último aviso</th>
                    <th>Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {docs.map((doc) => {
                    const badge = expiringDocBadge(doc);
                    return (
                      <tr key={doc.id} className="hover:bg-base-200">
                        <td className="min-w-40">
                          <Link href={employeeDocsHref(doc.employee.id)} className="link link-hover font-medium">
                            <span className="text-base-content/60 tabular-nums">#{doc.employee.employeeNumber}</span>{" "}
                            {doc.employee.name}
                          </Link>
                          {doc.employee.department && (
                            <span className="text-base-content/60 block text-xs">{doc.employee.department.name}</span>
                          )}
                        </td>
                        <td>{doc.type.name}</td>
                        <td className="whitespace-nowrap tabular-nums">{formatShortDate(doc.expiresAt)}</td>
                        <td>
                          <span className={`badge badge-soft badge-sm whitespace-nowrap ${badge.badge}`}>{badge.label}</span>
                        </td>
                        <td className="min-w-32">
                          {doc.uploadedBy ? (
                            <>
                              {doc.uploadedBy.name}
                              <span className="text-base-content/60 block text-xs">
                                {fullDate.format(new Date(doc.uploadedBy.at))}
                              </span>
                            </>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="whitespace-nowrap">
                          {doc.lastNotice
                            ? `Aviso de ${noticeDaysLabel(doc.lastNotice.days).toLowerCase()} · ${dayMonth.format(new Date(doc.lastNotice.at))}`
                            : "-"}
                        </td>
                        <td className="max-w-60 break-words">{doc.notes || "-"}</td>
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
    </PendingNavigationRoot>
  );
}
