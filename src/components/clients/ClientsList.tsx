"use client";

import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import { Building2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import SelectionBar from "@/components/ui/list/SelectionBar";
import SortableHeader from "@/components/ui/list/SortableHeader";
import useListSelection from "@/components/ui/list/useListSelection";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { CardsSkeleton, TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { CLIENT_FILTER_GROUPS } from "@/lib/clients/filters";
import { creditLabel, type IClient } from "@/lib/clients/interface";
import { CLIENTS_PATH, newClientHref } from "@/lib/clients/routes";
import { listHref } from "@/lib/listParams";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import ClientsActions from "./ClientsActions";

// Columnas de las tarjetas (las comparte su skeleton)
const CARDS_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";

const principalContact = (client: IClient) => client.contacts.find((contact) => contact.principal) ?? client.contacts[0];

export default function ClientsList({
  clients,
  total,
  page,
  limit,
  view,
  access,
}: {
  clients: IClient[];
  total: number;
  page: number;
  limit: number;
  view: "cards" | "table";
  // Permisos del usuario en Clientes: alta, importar, archivar y eliminar
  access: IModuleAccess;
}) {
  // La ficha se abre con los filtros de la lista: el paginador ‹ › y el regreso los respetan
  const searchParams = useSearchParams();
  const detailHref = (id: string) => listHref(CLIENTS_PATH, searchParams, { id });
  // La selección se limpia al cambiar de página o de filtros (cambiar de vista no cuenta)
  const resetParams = new URLSearchParams(searchParams.toString());
  resetParams.delete("view");
  const selection = useListSelection(
    clients.map((client) => client.id),
    total,
    resetParams.toString(),
  );

  return (
    <ListLayout>
      <PageTitle title="Clientes" />
      <ListToolbar
        showViewToggle
        createLabel="Nuevo"
        createHref={access.create ? newClientHref : undefined}
        filterGroups={CLIENT_FILTER_GROUPS}
        searchPlaceholder="Buscar por código, nombre, RFC, actividad o etiqueta..."
        actions={<ClientsActions view={view} access={access} selection={selection} />}
      />

      <ListBody>
      <PendingSwap skeleton={view === "table" ? <TableSkeleton columns={9} checkbox /> : <CardsSkeleton gridClassName={CARDS_GRID} />}>
        {!clients.length ? (
          <StateMessage message="No se encontraron clientes." />
        ) : view === "table" ? (
          <div className={TABLE_WRAPPER}>
            <SelectionBar selection={selection} noun="clientes" />
            <table className="table table-sm">
              <thead className={STICKY_HEAD}>
                <tr>
                  <th className="w-8">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      aria-label="Seleccionar la página"
                      checked={selection.allOnPage}
                      ref={(input) => {
                        if (input) input.indeterminate = selection.someOnPage;
                      }}
                      onChange={selection.togglePage}
                    />
                  </th>
                  <SortableHeader field="code" label="Código" />
                  <SortableHeader field="name" label="Nombre" />
                  <SortableHeader field="active" label="Estatus" />
                  <SortableHeader field="rfc" label="RFC" />
                  <SortableHeader field="activity" label="Actividad" />
                  <SortableHeader field="city" label="Ciudad" />
                  {/* El vendedor viene de otra colección: no se ordena aquí (se trabaja exportando) */}
                  <th>Vendedor</th>
                  <SortableHeader field="creditDays" label="Días de crédito" className="text-right" align="right" />
                  <SortableHeader field="creditLimit" label="Límite" className="text-right" align="right" />
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client.id} className={`hover:bg-base-200 ${selection.isSelected(client.id) ? "bg-base-200" : ""}`}>
                    <td>
                      <input
                        type="checkbox"
                        className="checkbox checkbox-sm"
                        aria-label={`Seleccionar ${client.name}`}
                        checked={selection.allMatching || selection.isSelected(client.id)}
                        onChange={() => selection.toggle(client.id)}
                      />
                    </td>
                    <td className="whitespace-nowrap">{client.code}</td>
                    <td className="font-medium">
                      <Link href={detailHref(client.id)} className="link link-hover">
                        {client.name}
                      </Link>
                      {client.tradeName && <span className="text-base-content/60 block text-xs">{client.tradeName}</span>}
                    </td>
                    <td>
                      <StatusBadge active={client.active} />
                    </td>
                    <td className="whitespace-nowrap">{client.fiscal?.rfc || "-"}</td>
                    <td className="max-w-48 truncate">{client.activity || "-"}</td>
                    <td>{client.address?.city || "-"}</td>
                    <td>{client.salespersonName || "-"}</td>
                    <td className="text-right">{client.creditDays ? client.creditDays : "Contado"}</td>
                    <td className="text-right whitespace-nowrap">
                      {client.creditDays && client.creditLimit != null
                        ? new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(client.creditLimit)
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={CARDS_GRID}>
            {clients.map((client) => {
              const contact = principalContact(client);
              return (
                <Link
                  key={client.id}
                  href={detailHref(client.id)}
                  className="card card-border bg-base-100 group shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="card-body min-w-0 gap-1 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Building2 className="text-base-content/40 size-5 shrink-0" aria-hidden="true" />
                        <h2 className="truncate font-semibold group-hover:underline" title={client.name}>
                          {client.name}
                        </h2>
                      </div>
                      <StatusBadge active={client.active} />
                    </div>
                    <p className="text-base-content/60 text-xs">
                      {[client.code, client.fiscal?.rfc, client.activity].filter(Boolean).join(" · ")}
                    </p>
                    {client.address?.city && <p className="text-sm">{[client.address.city, client.address.state].join(", ")}</p>}
                    {contact && <p className="text-base-content/70 truncate text-sm">{[contact.name, contact.phone || contact.email].filter(Boolean).join(" · ")}</p>}
                    <div className="mt-auto flex flex-wrap gap-1 pt-2">
                      <span className="badge badge-ghost badge-sm">{creditLabel(client)}</span>
                      {client.salespersonName && <span className="badge badge-ghost badge-sm">{client.salespersonName}</span>}
                      {client.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="badge badge-outline badge-sm">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </PendingSwap>
      </ListBody>

      <Pagination page={page} limit={limit} total={total} />
    </ListLayout>
  );
}
