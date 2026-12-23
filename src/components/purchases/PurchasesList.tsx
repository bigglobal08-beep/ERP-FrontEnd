"use client";

import RelationBadges from "@/components/ui/documents/RelationBadges";
import StageTabs from "@/components/ui/documents/StageTabs";
import type { StageCounts } from "@/lib/documents/stages";
import { FileUp } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import SortableHeader from "@/components/ui/list/SortableHeader";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import CreateSupplierInvoiceButton from "@/components/payables/CreateSupplierInvoiceButton";
import SelectionBar from "@/components/ui/list/SelectionBar";
import useListSelection from "@/components/ui/list/useListSelection";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { listHref } from "@/lib/listParams";
import { uploadSupplierInvoiceHref } from "@/lib/payables/routes";
import type { FilterGroup } from "@/lib/listSearch";
import { deliveryCounter, PURCHASE_STATUS_BADGE, PURCHASE_STATUS_LABELS, purchaseMoney, type IPurchaseOrder } from "@/lib/purchases/interface";
import PurchasesActions from "./PurchasesActions";
import { newQuotationHref, purchaseFilterGroups, purchasePath, type PurchaseView } from "@/lib/purchases/routes";

const shortDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)) : "-";

/** Lista de Cotizaciones u Órdenes de compra (la misma colección, filtrada por estado). */
export default function PurchasesList({
  view,
  orders,
  total,
  counts,
  page,
  limit,
  branchFilter,
  buyers,
  canCreate,
  canInvoice = false,
}: {
  view: PurchaseView;
  orders: IPurchaseOrder[];
  total: number;
  // Números de las pestañas por etapa
  counts: StageCounts;
  page: number;
  limit: number;
  // Filtro Sucursal (por defecto la actual del selector)
  branchFilter: FilterGroup | null;
  // Usuarios para el filtro Comprador
  buyers: { id: string; name: string }[];
  // Crear cotizaciones (permiso y acción de la vista)
  canCreate: boolean;
  // Subir la factura del proveedor de varias órdenes elegidas (Facturación → Facturas de proveedor)
  canInvoice?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const path = purchasePath(view);
  const detailHref = (id: string) => listHref(path, searchParams, { id });
  const isOrders = view === "orders";
  // Selección para facturar: solo órdenes confirmadas con algo sin facturar
  const selectable = isOrders && canInvoice;
  const billable = (order: IPurchaseOrder) => ["confirmed", "partial", "done"].includes(order.status) && order.billingStatus !== "full";
  const selection = useListSelection(
    selectable ? orders.filter(billable).map((order) => order.id) : [],
    selectable ? orders.filter(billable).length : 0,
    searchParams.toString(),
  );
  const [invoiceError, setInvoiceError] = useState("");
  const chosen = orders.filter((order) => selection.isSelected(order.id));
  // Una factura es de un solo proveedor y una moneda
  const chosenProblem =
    new Set(chosen.map((order) => order.supplier.id)).size > 1
      ? "Elige órdenes de un solo proveedor."
      : new Set(chosen.map((order) => order.currency)).size > 1
        ? "Elige órdenes de la misma moneda."
        : "";
  const invoiceSelected = () => {
    if (chosenProblem) return setInvoiceError(chosenProblem);
    router.push(
      uploadSupplierInvoiceHref(
        "invoice",
        chosen.map((order) => order.id),
      ),
    );
  };

  return (
    <ListLayout>
      <PageTitle title={isOrders ? "Órdenes de compra" : "Cotizaciones"} />
      <StageTabs list={isOrders ? "purchase-orders" : "purchase-quotations"} counts={counts} />
      <ListToolbar
        createLabel="Nueva cotización"
        createHref={canCreate ? newQuotationHref : undefined}
        filterGroups={purchaseFilterGroups(view, branchFilter, buyers)}
        searchPlaceholder="Buscar por folio, proveedor, referencia o producto..."
        actions={<PurchasesActions view={view} canImport={canCreate} />}
      />
      <ListBody>
        {selectable && !!selection.ids.length && (
          <div className="flex flex-wrap items-center gap-2">
            <SelectionBar selection={selection} noun="órdenes" />
            {chosenProblem ? (
              <span className="text-warning mb-2 text-sm">{chosenProblem}</span>
            ) : (
              <CreateSupplierInvoiceButton
                orderIds={chosen.map((order) => order.id)}
                folios={chosen.map((order) => order.folio)}
                className="btn btn-primary btn-xs mb-2"
                onError={setInvoiceError}
              />
            )}
            <button type="button" className="btn btn-xs mb-2" onClick={invoiceSelected}>
              <FileUp className="size-3.5" /> Subir XML del proveedor
            </button>
            {invoiceError && <span className="text-error mb-2 text-sm">{invoiceError}</span>}
          </div>
        )}
        <PendingSwap skeleton={<TableSkeleton rows={10} columns={isOrders ? 11 : 9} />}>
          {!orders.length ? (
            <StateMessage message={isOrders ? "Sin órdenes de compra." : "Sin cotizaciones."} />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    {selectable && (
                      <th className="w-8">
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          aria-label="Seleccionar las órdenes por facturar de la página"
                          checked={selection.allOnPage}
                          ref={(input) => {
                            if (input) input.indeterminate = selection.someOnPage;
                          }}
                          onChange={selection.togglePage}
                        />
                      </th>
                    )}
                    <SortableHeader field="folio" label="Folio" />
                    <SortableHeader field="supplier" label="Proveedor" />
                    <th>Referencia</th>
                    <SortableHeader field="date" label="Fecha" />
                    <SortableHeader field="expectedDate" label="Entrega" />
                    {isOrders && <th>Días</th>}
                    <th>Comprador</th>
                    <th>Almacén</th>
                    <SortableHeader field="total" label="Total" className="text-right" align="right" />
                    {isOrders && <th className="text-right">Recibido</th>}
                    <SortableHeader field="status" label="Estatus" />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className={`hover:bg-base-200 ${selection.isSelected(order.id) ? "bg-base-200" : ""}`}>
                      {selectable && (
                        <td>
                          {billable(order) && (
                            <input
                              type="checkbox"
                              className="checkbox checkbox-sm"
                              aria-label={`Seleccionar ${order.folio}`}
                              checked={selection.isSelected(order.id)}
                              onChange={() => {
                                setInvoiceError("");
                                selection.toggle(order.id);
                              }}
                            />
                          )}
                        </td>
                      )}
                      <td className="whitespace-nowrap">
                        <Link href={detailHref(order.id)} className="link link-hover font-mono text-sm">
                          {order.folio}
                        </Link>
                      </td>
                      <td className="font-medium">{order.supplier.name}</td>
                      <td className="text-sm">{order.supplierReference ?? "-"}</td>
                      <td className="whitespace-nowrap">{shortDate(order.date)}</td>
                      <td className="whitespace-nowrap">{shortDate(order.expectedDate)}</td>
                      {isOrders && (
                        <td className="whitespace-nowrap">
                          {(() => {
                            const counter = deliveryCounter(order);
                            if (!counter) return "-";
                            const tone = { normal: "", warning: "badge-warning", error: "badge-error", success: "badge-success" }[counter.tone];
                            return <span className={`badge badge-soft badge-sm ${tone}`}>{counter.text}</span>;
                          })()}
                        </td>
                      )}
                      <td className="text-sm">{order.buyerName ?? "-"}</td>
                      <td>
                        {order.warehouseCode} <span className="text-base-content/60 text-xs">{order.branchName}</span>
                      </td>
                      <td className="text-right whitespace-nowrap tabular-nums">{purchaseMoney(order.total, order.currency)}</td>
                      {isOrders && <td className="text-right tabular-nums">{Math.round(order.receivedRatio * 100)}%</td>}
                      <td>
                        <span className={`badge badge-soft badge-sm ${PURCHASE_STATUS_BADGE[order.status]}`}>{PURCHASE_STATUS_LABELS[order.status]}</span>
                        <span className="ml-1">
                          <RelationBadges relations={order.relations} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PendingSwap>
      </ListBody>
      <Pagination page={page} limit={limit} total={total} />
    </ListLayout>
  );
}
