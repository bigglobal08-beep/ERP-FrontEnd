import SupplierInvoicesPage from "@/components/payables/SupplierInvoicesPage";
import type { RawSearchParams } from "@/lib/listParams";

// Facturas de proveedor: lista, ?id= la ficha y ?view_type=form subir el XML (desde Compras con ?orderIds=).
export default function PageSupplierInvoices({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <SupplierInvoicesPage kind="invoice" searchParams={searchParams} />;
}
