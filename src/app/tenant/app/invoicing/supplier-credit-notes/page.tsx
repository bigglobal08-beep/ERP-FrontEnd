import SupplierInvoicesPage from "@/components/payables/SupplierInvoicesPage";
import type { RawSearchParams } from "@/lib/listParams";

// Notas de crédito de proveedor: lista, ?id= la ficha y ?view_type=form subir el XML.
export default function PageSupplierCreditNotes({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <SupplierInvoicesPage kind="credit_note" searchParams={searchParams} />;
}
