"use client";

import { PackageOpen, Truck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { fetchProductPurchaseHistory, fetchProductSalesHistory } from "@/app/actions/products-actions";
import { invoiceHref } from "@/lib/invoices/routes";
import { supplierInvoiceHref } from "@/lib/payables/routes";
import type { IProductPurchaseHistory, IProductSalesHistory } from "@/lib/products/history";
import { purchaseHref } from "@/lib/purchases/routes";
import { saleHref } from "@/lib/sales/routes";

const money = (amount: number, currency: string) => new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(amount);
const qty = (value: number) => new Intl.NumberFormat("es-MX", { maximumFractionDigits: 4 }).format(value);
const day = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)) : "-";

type Loaded<T> = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: T };

/** Carga la pestaña la primera vez que se abre (y no otra vez mientras siga la ficha). */
function useHistory<T>(load: () => Promise<{ success: boolean; message: string; data?: T | null }>) {
  const [state, setState] = useState<Loaded<T>>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    load().then((res) => {
      if (!alive) return;
      setState(res.success && res.data ? { status: "ready", data: res.data } : { status: "error", message: res.message });
    });
    return () => {
      alive = false;
    };
    // Solo al montar: el producto no cambia dentro de la misma ficha
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

/** Tarjeta del encabezado: Por llegar / Por salir, con los documentos pendientes. */
function PendingCard({
  icon,
  title,
  quantity,
  unit,
  empty,
  children,
}: {
  icon: ReactNode;
  title: string;
  quantity: number;
  unit: string;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section className="card card-border bg-base-100">
      <div className="card-body gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-semibold">
            {icon}
            {title}
          </h3>
          <p className="text-2xl font-bold tabular-nums">
            {qty(quantity)} <span className="text-base-content/60 text-sm font-normal">{unit}</span>
          </p>
        </div>
        {quantity > 0 ? children : <p className="text-base-content/60 text-sm">{empty}</p>}
      </div>
    </section>
  );
}

function StateBox({ state }: { state: Loaded<unknown> }) {
  if (state.status === "loading")
    return (
      <div className="flex items-center gap-2 py-6 text-sm" role="status">
        <span className="loading loading-spinner loading-sm" /> Cargando...
      </div>
    );
  if (state.status === "error") return <div className="alert alert-error alert-soft text-sm">{state.message}</div>;
  return null;
}

const truncatedNote = <p className="text-base-content/60 text-xs">Se muestran los últimos 100 movimientos.</p>;

/** Pestaña Compras: por llegar (órdenes confirmadas) y lo facturado por los proveedores (facturas registradas). */
export function ProductPurchaseHistory({ productId, unit }: { productId: string; unit: string }) {
  const state = useHistory<IProductPurchaseHistory>(() => fetchProductPurchaseHistory(productId));
  if (state.status !== "ready") return <StateBox state={state} />;
  const { incoming, history, truncated } = state.data;
  return (
    <div className="flex flex-col gap-4">
      <PendingCard
        icon={<Truck className="size-5" aria-hidden="true" />}
        title="Por llegar"
        quantity={incoming.quantity}
        unit={unit}
        empty="No hay órdenes de compra confirmadas pendientes de recibir."
      >
        <ul className="divide-base-200 divide-y text-sm">
          {incoming.orders.map((order) => (
            <li key={order.orderId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
              <Link href={purchaseHref(order.orderId, "confirmed")} className="link font-mono">
                {order.folio}
              </Link>
              <span className="min-w-0 flex-1 truncate">{order.supplierName}</span>
              <span className={order.overdue ? "text-error" : "text-base-content/60"}>
                {order.expectedDate ? `Llega ${day(order.expectedDate)}${order.overdue ? " (atrasada)" : ""}` : "Sin fecha de entrega"}
              </span>
              <span className="w-24 text-right font-medium tabular-nums">{qty(order.pending)}</span>
            </li>
          ))}
        </ul>
      </PendingCard>

      <section>
        <h3 className="mb-2 font-semibold">Historial de compras</h3>
        {history.length ? (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Proveedor</th>
                  <th>Fecha de factura</th>
                  <th>Factura</th>
                  <th className="text-right">Cantidad</th>
                  <th className="text-right">Precio unitario</th>
                  <th className="text-right">Total (sin IVA)</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row, index) => (
                  <tr key={`${row.invoiceId}-${row.orderId}-${index}`}>
                    <td>{row.supplierName}</td>
                    <td className="whitespace-nowrap">{day(row.date)}</td>
                    <td className="whitespace-nowrap">
                      <Link href={supplierInvoiceHref(row.invoiceId)} className="link font-mono">
                        {row.folio ?? "-"}
                      </Link>
                      <span className="text-base-content/60 ml-1 text-xs">
                        {[row.supplierFolio, row.orderFolio].filter(Boolean).join(" · ")}
                      </span>
                    </td>
                    <td className="text-right tabular-nums">{qty(row.quantity)}</td>
                    <td className="text-right tabular-nums">{money(row.unitPrice, row.currency)}</td>
                    <td className="text-right font-medium tabular-nums">{money(row.subtotal, row.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-base-content/60 text-sm">Todavía no hay facturas de proveedor registradas de este producto.</p>
        )}
        {truncated && truncatedNote}
      </section>
    </div>
  );
}

/** Pestaña Ventas: por salir (pedidos confirmados) y lo facturado a los clientes (facturas timbradas). */
export function ProductSalesHistory({ productId, unit }: { productId: string; unit: string }) {
  const state = useHistory<IProductSalesHistory>(() => fetchProductSalesHistory(productId));
  if (state.status !== "ready") return <StateBox state={state} />;
  const { outgoing, history, truncated } = state.data;
  return (
    <div className="flex flex-col gap-4">
      <PendingCard
        icon={<PackageOpen className="size-5" aria-hidden="true" />}
        title="Por salir"
        quantity={outgoing.quantity}
        unit={unit}
        empty="No hay pedidos confirmados pendientes de salir."
      >
        <ul className="divide-base-200 divide-y text-sm">
          {outgoing.orders.map((order) => (
            <li key={order.orderId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
              <Link href={saleHref(order.orderId, "confirmed")} className="link font-mono">
                {order.folio}
              </Link>
              <span className="min-w-0 flex-1 truncate">{order.clientName}</span>
              <span className={order.overdue ? "text-error" : "text-base-content/60"}>
                {order.expectedDate ? `Entrega ${day(order.expectedDate)}${order.overdue ? " (atrasado)" : ""}` : "Sin fecha de entrega"}
              </span>
              <span className="w-24 text-right font-medium tabular-nums">{qty(order.pending)}</span>
            </li>
          ))}
        </ul>
      </PendingCard>

      <section>
        <h3 className="mb-2 font-semibold">Historial de ventas</h3>
        {history.length ? (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Fecha de factura</th>
                  <th>Factura</th>
                  <th>Vendedor (atendió)</th>
                  <th>Cliente</th>
                  <th>Lista de precio</th>
                  <th className="text-right">Precio</th>
                  <th className="text-right">Cantidad</th>
                  <th className="text-right">Total (sin IVA)</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row, index) => (
                  <tr key={`${row.invoiceId}-${row.orderId}-${index}`}>
                    <td className="whitespace-nowrap">{day(row.date)}</td>
                    <td className="whitespace-nowrap">
                      <Link href={invoiceHref(row.invoiceId)} className="link font-mono">
                        {row.folio ?? "-"}
                      </Link>
                      <span className="text-base-content/60 ml-1 text-xs">{row.orderFolio}</span>
                    </td>
                    <td>{row.attendedByName ?? "-"}</td>
                    <td>{row.clientName}</td>
                    <td>{row.priceList ?? <span className="text-base-content/50">Precio libre</span>}</td>
                    <td className="text-right tabular-nums">
                      {money(row.unitPrice, row.currency)}
                      {row.discount > 0 && <span className="text-base-content/60 block text-xs">con {row.discount} % desc.</span>}
                    </td>
                    <td className="text-right tabular-nums">
                      {qty(row.quantity)}
                      {row.creditedQuantity > 0 && <span className="text-warning block text-xs">{qty(row.creditedQuantity)} devuelto</span>}
                    </td>
                    <td className="text-right font-medium tabular-nums">{money(row.subtotal, row.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-base-content/60 text-sm">Todavía no hay facturas timbradas de este producto.</p>
        )}
        {truncated && truncatedNote}
      </section>
    </div>
  );
}
