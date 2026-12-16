import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";

// Notas de crédito de proveedor: próximamente (cuentas por pagar; requerirá Compras).
export default function PageSupplierCreditNotes() {
  return (
    <>
      <PageTitle title="Notas de crédito de proveedor" />
      <StateMessage message="Próximamente: Registrar las notas de crédito que te emiten tus proveedores (devoluciones y descuentos) y restarlas del saldo de su factura." />
    </>
  );
}
