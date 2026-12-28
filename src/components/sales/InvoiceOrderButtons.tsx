"use client";

import { FileText, Stamp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { invoiceFromOrder } from "@/app/actions/invoices-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import { invoiceHref } from "@/lib/invoices/routes";
import { PAYMENT_FORMS } from "@/lib/sat/catalogs";

/**
 * Facturar desde el pedido: todo lo entregado sin facturar con los datos fiscales del pedido. "Facturar" deja el
 * borrador para revisarlo; "Facturar y timbrar" lo timbra de una vez (y lo manda por correo si está activo).
 * askPaymentForm: pedido de contado sin forma de pago; se pregunta aquí porque el pedido confirmado ya no se edita.
 */
export default function InvoiceOrderButtons({
  orderId,
  folio,
  canStamp,
  askPaymentForm,
}: {
  orderId: string;
  folio: string;
  canStamp: boolean;
  askPaymentForm: boolean;
}) {
  const router = useRouter();
  // Diálogo de forma de pago abierto: null = cerrado; si no, si al aceptar también se timbra
  const [asking, setAsking] = useState<{ stamp: boolean } | null>(null);
  const [paymentForm, setPaymentForm] = useState("");
  const create = async (stamp: boolean, form: string | null) => {
    const res = await withLoading(invoiceFromOrder(orderId, stamp, form), stamp ? "Timbrando..." : "Creando...");
    if (!res.success || !res.data) return modalError(res.message);
    // Si no se pudo timbrar, el back deja el borrador y explica por qué: no se muestra como éxito
    if (stamp) await (res.data.status === "stamped" ? modalSuccess(res.message) : modalWarning(res.message));
    router.push(invoiceHref(res.data.id));
  };
  const run = async (stamp: boolean) => {
    if (askPaymentForm) return setAsking({ stamp });
    if (stamp && !(await modalConfirm(`¿Facturar y timbrar lo entregado del pedido ${folio}? Usa la forma, método y uso de CFDI del pedido.`))) return;
    await create(stamp, null);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-sm" onClick={() => run(false)}>
        <FileText className="size-4" />
        Facturar
      </button>
      {canStamp && (
        <button type="button" className="btn btn-primary btn-sm" onClick={() => run(true)}>
          <Stamp className="size-4" />
          Facturar y timbrar
        </button>
      )}
      {asking && (
        <FormDialog title={`${asking.stamp ? "Facturar y timbrar" : "Facturar"} · ${folio}`} onClose={() => setAsking(null)}>
          <p className="text-base-content/70 mb-3 text-sm">El pedido es de contado y no trae forma de pago. ¿Cómo pagó el cliente?</p>
          <label className="mb-4 flex flex-col gap-1 text-sm">
            <span className="font-medium">Forma de pago *</span>
            <select className="select select-sm w-full" value={paymentForm} onChange={(event) => setPaymentForm(event.target.value)}>
              <option value="">Elige</option>
              {PAYMENT_FORMS.filter((item) => item.value !== "99").map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-sm" onClick={() => setAsking(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!paymentForm}
              onClick={() => {
                const { stamp } = asking;
                setAsking(null);
                void create(stamp, paymentForm);
              }}
            >
              {asking.stamp ? "Facturar y timbrar" : "Crear borrador"}
            </button>
          </div>
        </FormDialog>
      )}
    </div>
  );
}
