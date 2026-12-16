import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";

// Pagos a proveedor: próximamente (cuentas por pagar; requerirá Compras).
export default function PageSupplierPayments() {
  return (
    <>
      <PageTitle title="Pagos a proveedor" />
      <StateMessage message="Próximamente: Registrar lo que pagas a tus proveedores, aplicarlo a sus facturas y recibir sus complementos de pago." />
    </>
  );
}
