import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";

// Facturas de proveedor: próximamente (cuentas por pagar; requerirá Compras).
export default function PageSupplierInvoices() {
  return (
    <>
      <PageTitle title="Facturas de proveedor" />
      <StateMessage message="Próximamente: Recibir el XML de las facturas de tus proveedores, validarlo contra el SAT y ligarlo a la orden de compra y su recepción." />
    </>
  );
}
