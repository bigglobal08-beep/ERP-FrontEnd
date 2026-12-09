"use client";

import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import { Truck } from "lucide-react";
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
import { SUPPLIER_FILTER_GROUPS } from "@/lib/suppliers/filters";
import { supplierCreditLabel, type ISupplier } from "@/lib/suppliers/interface";
import { newSupplierHref, SUPPLIERS_PATH } from "@/lib/suppliers/routes";
import { listHref } from "@/lib/listParams";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import SuppliersActions from "./SuppliersActions";

// Columnas de las tarjetas (las comparte su skeleton)
const CARDS_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";

const principalContact = (supplier: ISupplier) => supplier.contacts.find((contact) => contact.principal) ?? supplier.contacts[0];

export default function SuppliersList({
  suppliers,
  total,
  page,
  limit,
  view,
  access,
}: {
  suppliers: ISupplier[];
  total: number;
  page: number;
  limit: number;
  view: "cards" | "table";
  // Permisos del usuario en Proveedores: alta, importar, archivar y eliminar
  access: IModuleAccess;
}) {
  // La ficha se abre con los filtros de la lista: el paginador ‹ › y el regreso los respetan
  const searchParams = useSearchParams();
  const detailHref = (id: string) => listHref(SUPPLIERS_PATH, searchParams, { id });
  // La selección se limpia al cambiar de página o de filtros (cambiar de vista no cuenta)
  const resetParams = new URLSearchParams(searchParams.toString());
  resetParams.delete("view");
  const selection = useListSelection(
    suppliers.map((supplier) => supplier.id),
    total,
    resetParams.toString(),
  );

  return (
    <ListLayout>
      <PageTitle title="Proveedores" />
      <ListToolbar
        showViewToggle
        createLabel="Nuevo"
        createHref={access.create ? newSupplierHref : undefined}
        filterGroups={SUPPLIER_FILTER_GROUPS}
        searchPlaceholder="Buscar por código, nombre, RFC, actividad o etiqueta..."
        actions={<SuppliersActions view={view} access={access} selection={selection} />}
      />

      <ListBody>
      <PendingSwap skeleton={view === "table" ? <TableSkeleton columns={11} checkbox /> : <CardsSkeleton gridClassName={CARDS_GRID} />}>
        {!suppliers.length ? (
          <StateMessage message="No se encontraron proveedores." />
        ) : view === "table" ? (
          <div className={TABLE_WRAPPER}>
            <SelectionBar selection={selection} noun="proveedores" />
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
                  <th>Origen</th>
                  {/* El comprador viene de otra colección: no se ordena aquí */}
                  <th>Comprador</th>
                  <SortableHeader field="leadTimeDays" label="Entrega (días)" className="text-right" align="right" />
                  <SortableHeader field="creditDays" label="Días de crédito" className="text-right" align="right" />
                  <SortableHeader field="creditLimit" label="Límite" className="text-right" align="right" />
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier) => (
                  <tr key={supplier.id} className={`hover:bg-base-200 ${selection.isSelected(supplier.id) ? "bg-base-200" : ""}`}>
                    <td>
                      <input
                        type="checkbox"
                        className="checkbox checkbox-sm"
                        aria-label={`Seleccionar ${supplier.name}`}
                        checked={selection.allMatching || selection.isSelected(supplier.id)}
                        onChange={() => selection.toggle(supplier.id)}
                      />
                    </td>
                    <td className="whitespace-nowrap">{supplier.code}</td>
                    <td className="font-medium">
                      <Link href={detailHref(supplier.id)} className="link link-hover">
                        {supplier.name}
                      </Link>
                      {supplier.tradeName && <span className="text-base-content/60 block text-xs">{supplier.tradeName}</span>}
                    </td>
                    <td>
                      <StatusBadge active={supplier.active} />
                    </td>
                    <td className="whitespace-nowrap">{supplier.fiscal?.rfc || "-"}</td>
                    <td className="max-w-48 truncate">{supplier.activity || "-"}</td>
                    <td>{supplier.address?.city || "-"}</td>
                    <td className="whitespace-nowrap">{supplier.origin === "foreign" ? `Extranjero · ${supplier.currency}` : `Nacional · ${supplier.currency}`}</td>
                    <td>{supplier.buyerName || "-"}</td>
                    <td className="text-right">{supplier.leadTimeDays ?? "-"}</td>
                    <td className="text-right">{supplier.creditDays ? supplier.creditDays : "Contado"}</td>
                    <td className="text-right whitespace-nowrap">
                      {supplier.creditDays && supplier.creditLimit != null
                        ? new Intl.NumberFormat("es-MX", { style: "currency", currency: supplier.currency }).format(supplier.creditLimit)
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={CARDS_GRID}>
            {suppliers.map((supplier) => {
              const contact = principalContact(supplier);
              return (
                <Link
                  key={supplier.id}
                  href={detailHref(supplier.id)}
                  className="card card-border bg-base-100 group shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="card-body min-w-0 gap-1 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Truck className="text-base-content/40 size-5 shrink-0" aria-hidden="true" />
                        <h2 className="truncate font-semibold group-hover:underline" title={supplier.name}>
                          {supplier.name}
                        </h2>
                      </div>
                      <StatusBadge active={supplier.active} />
                    </div>
                    <p className="text-base-content/60 text-xs">
                      {[supplier.code, supplier.fiscal?.rfc, supplier.activity].filter(Boolean).join(" · ")}
                    </p>
                    {supplier.address?.city && <p className="text-sm">{[supplier.address.city, supplier.address.state].join(", ")}</p>}
                    {contact && <p className="text-base-content/70 truncate text-sm">{[contact.name, contact.phone || contact.email].filter(Boolean).join(" · ")}</p>}
                    <div className="mt-auto flex flex-wrap gap-1 pt-2">
                      <span className="badge badge-ghost badge-sm">{supplierCreditLabel(supplier)}</span>
                      {supplier.origin === "foreign" && <span className="badge badge-ghost badge-sm">Extranjero · {supplier.currency}</span>}
                      {supplier.leadTimeDays != null && <span className="badge badge-ghost badge-sm">Entrega {supplier.leadTimeDays} días</span>}
                      {supplier.buyerName && <span className="badge badge-ghost badge-sm">{supplier.buyerName}</span>}
                      {supplier.tags.slice(0, 3).map((tag) => (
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
