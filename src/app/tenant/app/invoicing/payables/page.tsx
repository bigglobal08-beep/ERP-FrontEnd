import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";

// Cuentas por pagar: próximamente (cuentas por pagar; requerirá Compras).
export default function PagePayables() {
  return (
    <>
      <PageTitle title="Cuentas por pagar" />
      <StateMessage message="Próximamente: Saldo por proveedor con su antigüedad y vencimientos." />
    </>
  );
}
