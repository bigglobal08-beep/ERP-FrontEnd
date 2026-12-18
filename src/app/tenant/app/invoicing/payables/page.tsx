import PayablesPage from "@/components/payables/PayablesPage";
import type { RawSearchParams } from "@/lib/listParams";

// Cuentas por pagar: saldo por proveedor, antigüedad y lo programado.
export default function PagePayables({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <PayablesPage searchParams={searchParams} />;
}
