"use client";

import IconLabel from "@/components/ui/IconLabel";
import useBranchLock from "@/hooks/useBranchLock";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { fetchAvailableAdvances, fetchInvoiceable, fetchInvoiceClients, saveInvoice } from "@/app/actions/invoices-actions";
import { currencyText } from "@/lib/currency";
import { withLoading } from "@/components/ui/modal/modal";
import { moneyText, type IAvailableAdvance, type IInvoice, type IInvoiceableOrder, type IInvoiceClientOption } from "@/lib/invoices/interface";
import { invoiceHref } from "@/lib/invoices/routes";
import { CFDI_USES, PAYMENT_FORMS } from "@/lib/sat/catalogs";

const key = (orderId: string, saleLineId: string) => `${orderId}:${saleLineId}`;

/**
 * Captura de la factura en borrador: cliente con algo entregado por facturar, sus pedidos con lo disponible por
 * partida (se marca y se ajusta la cantidad) y los datos fiscales (por defecto los del primer pedido).
 */
export default function InvoiceForm({ invoice }: { invoice: IInvoice | null }) {
  // Documento de la sucursal actual: no se cambia de sucursal mientras se captura
  useBranchLock(true);
  const router = useRouter();
  const [clients, setClients] = useState<IInvoiceClientOption[]>([]);
  const [clientId, setClientId] = useState(invoice?.client.id ?? "");
  const [orders, setOrders] = useState<IInvoiceableOrder[] | null>(null);
  // Cantidad a facturar por pedido y partida (vacío = no se factura)
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries((invoice?.lines ?? []).map((line) => [key(line.orderId, line.saleLineId), String(line.quantity)])),
  );
  const [paymentMethod, setPaymentMethod] = useState<"PUE" | "PPD" | "">(invoice?.paymentMethod ?? "");
  const [paymentForm, setPaymentForm] = useState(invoice?.paymentForm ?? "");
  const [cfdiUse, setCfdiUse] = useState(invoice?.cfdiUse ?? "");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  // Venta de mostrador (No requiere factura / Público en general) cuyo comprador pide su factura
  const [counterInput, setCounterInput] = useState("");
  // Anticipos del cliente por aplicar (saldo a favor) y cuánto se aplica de cada uno
  const [advances, setAdvances] = useState<IAvailableAdvance[]>([]);
  const [advanceAmounts, setAdvanceAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries((invoice?.advances ?? []).map((item) => [item.advanceId, String(item.amount)])),
  );
  useEffect(() => {
    if (!clientId) return;
    fetchAvailableAdvances(clientId, undefined, invoice?.id).then((res) => setAdvances(res.data ?? []));
  }, [clientId, invoice?.id]);
  const [counterFolio, setCounterFolio] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchInvoiceClients().then((res) => {
      const list = res.data ?? [];
      // Editando: el cliente de la factura aunque ya no tenga más por facturar
      if (invoice && !list.some((item) => item.id === invoice.client.id))
        list.unshift({ id: invoice.client.id, code: invoice.client.code, name: invoice.client.name, orders: 0 });
      setClients(list);
    });
  }, [invoice]);

  useEffect(() => {
    if (!clientId) return;
    fetchInvoiceable(clientId, invoice?.id, counterFolio || undefined).then((res) => {
      const list = res.data ?? [];
      if (counterFolio && !list.some((order) => order.folio === counterFolio))
        setError(`La venta ${counterFolio} no es de mostrador, no está entregada o ya se facturó (si está en una global, sustitúyela sin esa venta).`);
      // Lo que ya trae el borrador cuenta como disponible
      for (const line of invoice?.lines ?? []) {
        const order = list.find((item) => item.orderId === line.orderId);
        const found = order?.lines.find((item) => item.saleLineId === line.saleLineId);
        if (!found) {
          // Sin más por facturar: se muestra con lo del borrador
          const target = order ?? {
            orderId: line.orderId,
            folio: line.orderFolio,
            branchId: invoice!.branchId,
            date: "",
            paymentForm: null,
            paymentMethod: null,
            cfdiUse: null,
            creditDays: 0,
            lines: [],
          };
          target.lines.push({
            saleLineId: line.saleLineId,
            lineNumber: line.lineNumber,
            productId: line.productId,
            description: line.description,
            quantity: line.quantity,
            delivered: line.quantity,
            returned: 0,
            invoiced: 0,
            available: line.quantity,
            unitPrice: line.unitPrice,
            discount: line.discount,
          });
          if (!order) list.push(target);
        }
      }
      setOrders(list);
      // Nueva: datos fiscales del primer pedido
      if (!invoice && list[0]) {
        setPaymentMethod(list[0].paymentMethod ?? "PUE");
        setPaymentForm(list[0].paymentMethod === "PPD" ? "99" : (list[0].paymentForm ?? ""));
        setCfdiUse(list[0].cfdiUse ?? "G03");
      }
    });
  }, [clientId, invoice, counterFolio]);

  const chooseClient = (id: string) => {
    setClientId(id);
    setOrders(null);
    setQuantities({});
    setCounterFolio("");
    setCounterInput("");
    setAdvances([]);
    setAdvanceAmounts({});
  };

  // Totales estimados (el back recalcula con los impuestos del pedido)
  const estimate = useMemo(() => {
    let subtotal = 0;
    for (const order of orders ?? []) {
      for (const line of order.lines) {
        const qty = Number(quantities[key(order.orderId, line.saleLineId)] || 0);
        subtotal += qty * line.unitPrice * (1 - line.discount / 100);
      }
    }
    return subtotal;
  }, [orders, quantities]);

  const toggleOrder = (order: IInvoiceableOrder, checked: boolean) =>
    setQuantities((current) => {
      const next = { ...current };
      for (const line of order.lines) next[key(order.orderId, line.saleLineId)] = checked ? String(line.available) : "";
      return next;
    });

  const submit = async () => {
    setError("");
    const lines = (orders ?? []).flatMap((order) =>
      order.lines
        .map((line) => ({
          orderId: order.orderId,
          saleLineId: line.saleLineId,
          quantity: Number(quantities[key(order.orderId, line.saleLineId)] || 0),
          max: line.available,
        }))
        .filter((line) => line.quantity > 0),
    );
    if (!clientId) return setError("Elige el cliente.");
    if (!lines.length) return setError("Marca lo que se factura.");
    const over = lines.find((line) => line.quantity > line.max);
    if (over) return setError(`Una partida rebasa lo entregado por facturar (${over.max}).`);
    if (paymentMethod === "PUE" && (!paymentForm || paymentForm === "99")) return setError("PUE: elige la forma de pago.");
    const res = await withLoading(
      saveInvoice(invoice?.id ?? null, {
        clientId,
        paymentMethod: paymentMethod || null,
        paymentForm: paymentMethod === "PPD" ? "99" : paymentForm || null,
        cfdiUse: cfdiUse || null,
        notes: notes.trim() || null,
        lines: lines.map(({ orderId, saleLineId, quantity }) => ({ orderId, saleLineId, quantity })),
        advances: advances
          .map((item) => ({ advanceId: item.id, amount: Math.round(Number(advanceAmounts[item.id] || 0) * 100) / 100 }))
          .filter((item) => item.amount > 0),
      }),
      "Guardando...",
    );
    if (!res.success || !res.data) return setError(res.message);
    router.push(invoiceHref(res.data.id));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-medium"><IconLabel>Cliente *</IconLabel></span>
          <select className="select select-sm w-full" value={clientId} disabled={!!invoice} onChange={(event) => chooseClient(event.target.value)}>
            <option value="">{clients.length ? "Elige (con algo entregado por facturar)" : "Sin clientes por facturar"}</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.code} · {client.name}
                {client.orders ? ` (${client.orders} pedido${client.orders > 1 ? "s" : ""})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Método de pago</IconLabel></span>
          <select
            className="select select-sm w-full"
            value={paymentMethod}
            onChange={(event) => {
              const value = event.target.value as "PUE" | "PPD";
              setPaymentMethod(value);
              if (value === "PPD") setPaymentForm("99");
              else if (paymentForm === "99") setPaymentForm("");
            }}
          >
            <option value="PUE">PUE · Una sola exhibición</option>
            <option value="PPD">PPD · Parcialidades o diferido</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Forma de pago</IconLabel></span>
          <select
            className="select select-sm w-full"
            value={paymentForm}
            disabled={paymentMethod === "PPD"}
            onChange={(event) => setPaymentForm(event.target.value)}
          >
            <option value="">Elige</option>
            {PAYMENT_FORMS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-medium"><IconLabel>Uso del CFDI</IconLabel></span>
          <select className="select select-sm w-full" value={cfdiUse} onChange={(event) => setCfdiUse(event.target.value)}>
            {CFDI_USES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-medium"><IconLabel>Notas</IconLabel></span>
          <input className="input input-sm w-full" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>

      {clientId && (
        <div className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Venta de mostrador (opcional)</IconLabel></span>
            <input
              className="input input-sm w-56 font-mono"
              placeholder="Folio del pedido"
              maxLength={60}
              value={counterInput}
              onChange={(event) => setCounterInput(event.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!counterInput.trim()}
            onClick={() => {
              setError("");
              setCounterFolio(counterInput.trim());
            }}
          >
            Agregar a esta factura
          </button>
          <span className="text-base-content/60">El comprador de una venta sin factura (o a público en general) pide su factura a este cliente.</span>
        </div>
      )}
      {clientId && !orders && <p className="text-base-content/60 text-sm">Cargando pedidos...</p>}
      {orders && !orders.length && <p className="text-base-content/60 text-sm">Este cliente no tiene nada entregado por facturar.</p>}
      {orders?.map((order) => {
        const all = order.lines.every((line) => Number(quantities[key(order.orderId, line.saleLineId)] || 0) > 0);
        return (
          <div key={order.orderId} className="rounded-box border-base-300 border">
            <label className="bg-base-200 flex items-center gap-2 px-3 py-2 text-sm">
              <input type="checkbox" className="checkbox checkbox-sm" checked={all} onChange={(event) => toggleOrder(order, event.target.checked)} />
              <span className="font-mono font-medium">{order.folio}</span>
              {order.date && <span className="text-base-content/60">{order.date}</span>}
            </label>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th className="w-10 text-right">#</th>
                    <th>Producto</th>
                    <th className="text-right">Pedido</th>
                    <th className="text-right">Entregado</th>
                    <th className="text-right">Facturado</th>
                    <th className="text-right">Precio</th>
                    <th className="w-36">Facturar</th>
                  </tr>
                </thead>
                <tbody>
                  {order.lines.map((line) => (
                    <tr key={line.saleLineId}>
                      <td className="text-base-content/60 text-right tabular-nums">{line.lineNumber}</td>
                      <td>{line.description}</td>
                      <td className="text-right tabular-nums">{line.quantity}</td>
                      <td className="text-right tabular-nums">
                        {line.delivered}
                        {line.returned ? <span className="text-base-content/60 text-xs"> (−{line.returned} dev.)</span> : null}
                      </td>
                      <td className="text-right tabular-nums">{line.invoiced || "-"}</td>
                      <td className="text-right tabular-nums">
                        {moneyText(line.unitPrice)}
                        {line.discount ? <span className="text-base-content/60 text-xs"> −{line.discount}%</span> : null}
                      </td>
                      <td>
                        <input
                          type="number"
                          className="input input-xs w-28 text-right"
                          min={0}
                          max={line.available}
                          step="any"
                          placeholder={`hasta ${line.available}`}
                          value={quantities[key(order.orderId, line.saleLineId)] ?? ""}
                          onChange={(event) => setQuantities((current) => ({ ...current, [key(order.orderId, line.saleLineId)]: event.target.value }))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {advances.length > 0 && (
        <div className="rounded-box border-base-300 border">
          <div className="bg-base-200 px-3 py-2 text-sm">
            <span className="font-medium">Anticipos del cliente por aplicar</span>
            <span className="text-base-content/60">
              {" "}
              · se aplican al timbrar (relación 07 y nota de aplicación forma 30); deben ser de la moneda de la factura
            </span>
          </div>
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Anticipo</th>
                <th>Fecha</th>
                <th>Pedido</th>
                <th className="text-right">Total</th>
                <th className="text-right">Por aplicar</th>
                <th className="w-36">Aplicar</th>
              </tr>
            </thead>
            <tbody>
              {advances.map((item) => (
                <tr key={item.id}>
                  <td className="font-mono text-sm">{item.folio}</td>
                  <td>{item.date}</td>
                  <td className="font-mono text-xs">{item.orderFolio ?? "-"}</td>
                  <td className="text-right tabular-nums">{currencyText(item.total, item.currency)}</td>
                  <td className="text-right tabular-nums">{currencyText(item.available, item.currency)}</td>
                  <td>
                    <input
                      type="number"
                      className="input input-xs w-28 text-right"
                      min={0}
                      max={item.available}
                      step="any"
                      placeholder={`hasta ${item.available}`}
                      value={advanceAmounts[item.id] ?? ""}
                      onChange={(event) => setAdvanceAmounts((current) => ({ ...current, [item.id]: event.target.value }))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <span className="text-base-content/70 text-sm">Subtotal estimado: {moneyText(estimate)} (más impuestos)</span>
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={() => router.back()}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Guardar borrador
        </button>
      </div>
    </div>
  );
}
