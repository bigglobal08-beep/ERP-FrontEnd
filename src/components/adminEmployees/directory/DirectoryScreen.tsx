"use client";

import { Mail, MessageCircle, Phone, Smartphone } from "lucide-react";
import { useSearchParams } from "next/navigation";
import ListSearch from "@/components/ui/list/ListSearch";
import Pagination from "@/components/ui/list/Pagination";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { CardsSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { whatsappHref, type IDirectoryEntry } from "@/lib/adminEmployees/devices";
import { useUpdateParams } from "../employeeSelection";

type Option = { id: string; name: string };

const GRID = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

function Filters({ departments, branches }: { departments: Option[]; branches: Option[] }) {
  const update = useUpdateParams();
  const searchParams = useSearchParams();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <ListSearch placeholder="Buscar por nombre, número, extensión, correo o celular..." />
      {departments.length > 0 && (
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
      )}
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
      <label className="label cursor-pointer gap-2 text-sm">
        <input
          type="checkbox"
          className="toggle toggle-sm"
          checked={searchParams.get("withContact") === "true"}
          onChange={(event) => update({ withContact: event.target.checked ? "true" : "" })}
        />
        Solo con datos de contacto
      </label>
    </div>
  );
}

function EntryCard({ entry }: { entry: IDirectoryEntry }) {
  const empty = !entry.phones.length && !entry.extensions.length && !entry.emails.length;
  const subtitle = [entry.position?.name, entry.department?.name].filter(Boolean).join(" · ");
  return (
    <article className="border-base-300 bg-base-100 rounded-box flex flex-col gap-2 border p-4">
      <header className="min-w-0">
        <h2 className="font-semibold break-words">{entry.name}</h2>
        {subtitle && <p className="text-base-content/60 text-sm break-words">{subtitle}</p>}
      </header>
      {empty ? (
        <p className="text-base-content/50 text-sm">Sin datos de contacto</p>
      ) : (
        <ul className="flex flex-col gap-1.5 text-sm">
          {entry.phones.map((phone) => (
            <li key={phone.e164Number} className="flex flex-wrap items-center gap-2">
              <Smartphone className="text-base-content/60 size-4 shrink-0" aria-hidden="true" />
              <a href={`tel:${phone.e164Number}`} className="link link-hover tabular-nums">
                {phone.nationalNumber || phone.number}
              </a>
              <a
                href={whatsappHref(phone)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-xs text-success"
                aria-label={`WhatsApp a ${entry.name}`}
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                WhatsApp
              </a>
            </li>
          ))}
          {entry.extensions.map((extension) => (
            <li key={extension} className="flex items-center gap-2">
              <Phone className="text-base-content/60 size-4 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">Ext. {extension}</span>
            </li>
          ))}
          {entry.emails.map((email) => (
            <li key={email} className="flex min-w-0 items-center gap-2">
              <Mail className="text-base-content/60 size-4 shrink-0" aria-hidden="true" />
              <a href={`mailto:${email}`} className="link link-hover min-w-0 break-all">
                {email}
              </a>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/**
 * Directorio: una tarjeta por empleado activo con el celular, la extensión y el correo de la empresa que aportan sus
 * dispositivos. No es el organigrama. Lo usan RH y el portal del empleado (sin opciones de departamento y sucursal
 * cuando no se pueden leer).
 */
export default function DirectoryScreen({
  entries,
  total,
  page,
  limit,
  error,
  departments,
  branches,
}: {
  entries: IDirectoryEntry[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  departments: Option[];
  branches: Option[];
}) {
  return (
    <PendingNavigationRoot>
      <PageTitle title="Directorio" />
      <Filters departments={departments} branches={branches} />
      <PendingSwap skeleton={<CardsSkeleton count={8} gridClassName={GRID} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !entries.length ? (
          <StateMessage message="No se encontraron empleados con estos filtros." />
        ) : (
          <>
            <div className={GRID}>
              {entries.map((entry) => (
                <EntryCard key={entry.id} entry={entry} />
              ))}
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>
    </PendingNavigationRoot>
  );
}
