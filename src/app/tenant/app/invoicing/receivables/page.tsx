import ReceivablesPage from "@/components/invoices/ReceivablesPage";
import type { RawSearchParams } from "@/lib/listParams";

// Cuentas por cobrar: saldo por cliente y antigüedad.
export default function PageReceivables({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <ReceivablesPage searchParams={searchParams} />;
}
