import InvoicesPage from "@/components/invoices/InvoicesPage";
import type { RawSearchParams } from "@/lib/listParams";

// Anticipos de cliente: lista, ?id= la ficha y ?view_type=form la captura de uno nuevo.
export default function PageCustomerAdvances({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <InvoicesPage kind="advance" searchParams={searchParams} />;
}
