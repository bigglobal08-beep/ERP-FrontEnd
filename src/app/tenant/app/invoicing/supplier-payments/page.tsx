import SupplierPaymentsPage from "@/components/payables/SupplierPaymentsPage";
import type { RawSearchParams } from "@/lib/listParams";

// Pagos a proveedores: lista, ?id= la ficha y ?view_type=form programar (o cambiar con &id=).
export default function PageSupplierPayments({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <SupplierPaymentsPage searchParams={searchParams} />;
}
