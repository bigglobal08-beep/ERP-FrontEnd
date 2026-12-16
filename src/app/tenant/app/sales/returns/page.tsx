import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";

// Devoluciones de clientes: llegan en la fase 2 de Ventas (con la Salida por venta), entran a Cuarentena.
export default function PageSaleReturns() {
  return (
    <>
      <PageTitle title="Devoluciones de clientes" />
      <StateMessage message="Las devoluciones de clientes llegan con el surtido (fase 2 de Ventas): entrarán a Cuarentena para revisarse." />
    </>
  );
}
