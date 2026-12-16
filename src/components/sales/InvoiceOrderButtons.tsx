"use client";

import { FileText, Stamp } from "lucide-react";
import { useRouter } from "next/navigation";
import { invoiceFromOrder } from "@/app/actions/invoices-actions";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { invoiceHref } from "@/lib/invoices/routes";

/**
 * Facturar desde el pedido: todo lo entregado sin facturar con los datos fiscales del pedido. "Facturar" deja el
 * borrador para revisarlo; "Facturar y timbrar" lo timbra de una vez (y lo manda por correo si está activo).
 */
export default function InvoiceOrderButtons({ orderId, folio, canStamp }: { orderId: string; folio: string; canStamp: boolean }) {
  const router = useRouter();
  const run = async (stamp: boolean) => {
    if (stamp && !(await modalConfirm(`¿Facturar y timbrar lo entregado del pedido ${folio}? Usa la forma, método y uso de CFDI del pedido.`))) return;
    const res = await withLoading(invoiceFromOrder(orderId, stamp), stamp ? "Timbrando..." : "Creando...");
    if (!res.success || !res.data) return modalError(res.message);
    if (stamp) await modalSuccess(res.message);
    router.push(invoiceHref(res.data.id));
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
    </div>
  );
}
