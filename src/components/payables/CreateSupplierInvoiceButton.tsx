"use client";

import { FilePlus2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createSupplierInvoiceFromOrders } from "@/app/actions/payables-actions";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { supplierInvoiceHref } from "@/lib/payables/routes";

/**
 * Crea la factura del proveedor desde una o varias órdenes de compra, sin XML: toma lo recibido sin facturar con sus
 * precios e impuestos y abre el borrador para ajustarlo. El XML se adjunta después en la factura.
 */
export default function CreateSupplierInvoiceButton({
  orderIds,
  folios,
  className = "btn btn-outline btn-sm",
  onError,
}: {
  orderIds: string[];
  folios: string[];
  className?: string;
  // En la lista, el error se muestra junto a la selección
  onError?: (message: string) => void;
}) {
  const router = useRouter();
  const create = async () => {
    const text = folios.length === 1 ? `de la orden ${folios[0]}` : `de las órdenes ${folios.join(", ")}`;
    if (!(await modalConfirm(`¿Crear la factura del proveedor ${text} con lo recibido sin facturar? Queda en borrador y el XML se adjunta después.`))) return;
    const res = await withLoading(createSupplierInvoiceFromOrders({ purchaseOrderIds: orderIds }), "Creando factura...");
    if (!res.success || !res.data) return onError ? onError(res.message) : modalError(res.message);
    router.push(supplierInvoiceHref(res.data.id));
  };
  return (
    <button type="button" className={className} onClick={create}>
      <FilePlus2 className="size-4" />
      Crear factura
    </button>
  );
}
