"use client";

import { CheckCircle2, Hand, PackageOpen, UserCog, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchSaleStockKeepers, pickSaleOrder, releaseSaleOrder, takeSaleOrder } from "@/app/actions/sales-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import { saleDeliveryCounter, type IStockKeeperOption, type IToPickOrder } from "@/lib/sales/interface";
import { SALE_ORDERS_PATH, shipmentHref } from "@/lib/sales/routes";
import PickDialog from "./PickDialog";

const shortDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`)) : "-";
const time = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(value));

/** Tomar o asignar el pedido: elegir el almacenista que lo surte. */
function TakeDialog({
  order,
  branchId,
  reassign,
  onDone,
  onClose,
}: {
  order: IToPickOrder;
  branchId: string | null;
  reassign: boolean;
  onDone: (keeperId: string) => void;
  onClose: () => void;
}) {
  const [keepers, setKeepers] = useState<IStockKeeperOption[]>([]);
  const [keeperId, setKeeperId] = useState(order.picking?.keeperId ?? "");
  useEffect(() => {
    fetchSaleStockKeepers(branchId ?? undefined).then((res) => setKeepers(res.data ?? []));
  }, [branchId]);
  return (
    <FormDialog title={`${reassign ? "Reasignar" : "Tomar"} ${order.folio}`} onClose={onClose}>
      <p className="text-base-content/70 mb-3 text-sm">
        {reassign ? `Lo surte ${order.picking?.keeperName}; lo palomeado se conserva.` : "El pedido queda asignado a este almacenista mientras lo surte."}
      </p>
      <label className="mb-4 flex flex-col gap-1 text-sm">
        <span className="font-medium">Surtidor *</span>
        <select className="select select-sm w-full" value={keeperId} onChange={(event) => setKeeperId(event.target.value)}>
          <option value="">Elige</option>
          {keepers.map((keeper) => (
            <option key={keeper.id} value={keeper.id}>
              {keeper.position ? `${keeper.name} · ${keeper.position}` : keeper.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" disabled={!keeperId} onClick={() => onDone(keeperId)}>
          {reassign ? "Reasignar" : "Tomar pedido"}
        </button>
      </div>
    </FormDialog>
  );
}

/**
 * Por surtir: pedidos confirmados con partidas pendientes, lo más urgente primero. Un almacenista toma el pedido
 * (o un encargado se lo asigna), palomea lo que va tomando y termina el surtido.
 */
export default function ToPickList({
  orders,
  canPick,
  canAssign,
  branchId,
}: {
  orders: IToPickOrder[];
  canPick: boolean;
  canAssign: boolean;
  branchId: string | null;
}) {
  const router = useRouter();
  const [picking, setPicking] = useState<IToPickOrder | null>(null);
  const [taking, setTaking] = useState<{ order: IToPickOrder; reassign: boolean } | null>(null);

  const take = async (keeperId: string) => {
    if (!taking) return;
    const { order } = taking;
    setTaking(null);
    const res = await withLoading(takeSaleOrder(order.orderId, keeperId), "Guardando...");
    if (!res.success) return modalError(res.message);
    router.refresh();
  };

  const release = async (order: IToPickOrder) => {
    const ok = await modalConfirm(`${order.folio} deja de estar asignado a ${order.picking?.keeperName}; lo palomeado se borra (nada se ha movido).`, {
      title: "¿Soltar el pedido?",
      confirmText: "Soltar",
    });
    if (!ok) return;
    const res = await withLoading(releaseSaleOrder(order.orderId), "Guardando...");
    if (!res.success) return modalError(res.message);
    router.refresh();
  };

  const finish = async () => {
    if (!picking) return;
    const order = picking;
    const ok = await modalConfirm(`Se crea el envío de ${order.folio} con lo palomeado y pasa a revisión. Lo no palomeado sigue pendiente.`, {
      title: "¿Terminar el surtido?",
      confirmText: "Terminar",
    });
    if (!ok) return;
    setPicking(null);
    const res = await withLoading(pickSaleOrder(order.orderId, {}), "Surtiendo...");
    if (!res.success || !res.data) return modalError(res.message);
    await modalSuccess(res.message);
    router.push(shipmentHref(res.data.id));
  };

  if (!orders.length) return <StateMessage message="No hay pedidos por surtir." />;
  return (
    <>
      <div className="flex flex-col gap-3">
        {orders.map((order) => {
          const counter = saleDeliveryCounter({ status: "confirmed", expectedDate: order.expectedDate, deliveryStatus: "pending" });
          const tone = counter ? { normal: "", warning: "badge-warning", error: "badge-error" }[counter.tone] : "";
          const checked = new Map((order.picking?.lines ?? []).map((line) => [line.saleLineId, line.quantity]));
          const percent = order.lines.length ? Math.round((order.lines.filter((line) => checked.has(line.saleLineId)).length / order.lines.length) * 100) : 0;
          return (
            <div key={order.orderId} className="border-base-300 rounded-box border">
              <div className="bg-base-200 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                <Link href={`${SALE_ORDERS_PATH}?id=${encodeURIComponent(order.orderId)}`} className="link link-hover font-mono text-sm">
                  {order.folio}
                </Link>
                <span className="font-medium">{order.client}</span>
                {order.shippingMethod && <span className="badge badge-ghost badge-sm">{order.shippingMethod.name}</span>}
                <span className="text-base-content/60 text-xs">Atendió: {order.attendedByName ?? "-"}</span>
                <span className="text-base-content/60 text-xs">Entrega {shortDate(order.expectedDate)}</span>
                {counter && <span className={`badge badge-soft badge-sm ${tone}`}>{counter.text}</span>}
                {order.picking && (
                  <span className="flex items-center gap-2 text-xs">
                    <span className="badge badge-info badge-soft badge-sm">
                      Surtiendo: {order.picking.keeperName} · {time(order.picking.takenAt)}
                    </span>
                    <progress className="progress progress-primary w-24" value={percent} max={100} />
                    <span className="tabular-nums">{percent} %</span>
                  </span>
                )}
                <span className="ml-auto flex gap-1">
                  {!order.picking && (canPick || canAssign) && (
                    <button type="button" className="btn btn-primary btn-xs" onClick={() => setTaking({ order, reassign: false })}>
                      <Hand className="size-3.5" />
                      {canAssign ? "Tomar o asignar" : "Tomar pedido"}
                    </button>
                  )}
                  {order.picking && canPick && (
                    <button type="button" className="btn btn-primary btn-xs" onClick={() => setPicking(order)}>
                      <PackageOpen className="size-3.5" />
                      Surtir
                    </button>
                  )}
                  {order.picking && canAssign && (
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => setTaking({ order, reassign: true })}>
                      <UserCog className="size-3.5" />
                      Reasignar
                    </button>
                  )}
                  {order.picking && canPick && (
                    <button type="button" className="btn btn-ghost btn-xs" title="Soltar el pedido" onClick={() => release(order)}>
                      <X className="size-3.5" />
                    </button>
                  )}
                </span>
              </div>
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th className="w-8" />
                    <th className="w-10 text-right">#</th>
                    <th>SKU</th>
                    <th>Producto</th>
                    <th className="text-right">Por surtir</th>
                    <th className="text-right">Apartado</th>
                    <th className="text-right">Palomeado</th>
                  </tr>
                </thead>
                <tbody>
                  {order.lines.map((line) => {
                    const done = checked.get(line.saleLineId);
                    return (
                      <tr key={line.saleLineId} className={done ? "bg-success/10" : ""}>
                        <td>{done ? <CheckCircle2 className="text-success size-4" /> : null}</td>
                        <td className="text-base-content/60 text-right tabular-nums">{line.lineNumber}</td>
                        <td className="font-mono text-xs">{line.sku ?? "-"}</td>
                        <td>{line.name}</td>
                        <td className="text-right tabular-nums">{line.pending}</td>
                        <td
                          className={`text-right tabular-nums ${line.reserved < line.pending ? "text-warning font-semibold" : ""}`}
                          title={line.reserved < line.pending ? "Backorder: no alcanza lo apartado" : undefined}
                        >
                          {line.reserved}
                        </td>
                        <td className="text-right tabular-nums">
                          {done ?? "-"}
                          {done !== undefined && done < line.pending && (
                            <span className="text-warning ml-1 text-xs">(quedan {Math.round((line.pending - done) * 10000) / 10000})</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
      {taking && <TakeDialog order={taking.order} branchId={branchId} reassign={taking.reassign} onDone={take} onClose={() => setTaking(null)} />}
      {picking && (
        <PickDialog
          order={picking}
          onFinish={finish}
          onClose={() => {
            setPicking(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
