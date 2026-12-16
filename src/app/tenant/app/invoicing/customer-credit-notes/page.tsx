import InvoicesPage from "@/components/invoices/InvoicesPage";
import type { RawSearchParams } from "@/lib/listParams";

// Notas de crédito de cliente: lista y ?id= la ficha (se crean desde la factura timbrada).
export default function PageCustomerCreditNotes({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <InvoicesPage kind="credit_note" searchParams={searchParams} />;
}
