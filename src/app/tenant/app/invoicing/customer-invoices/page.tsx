import InvoicesPage from "@/components/invoices/InvoicesPage";
import type { RawSearchParams } from "@/lib/listParams";

// Facturas de cliente: lista, ?id= la ficha y ?view_type=form la captura de una nueva.
export default function PageCustomerInvoices({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <InvoicesPage kind="invoice" searchParams={searchParams} />;
}
