import PaymentsPage from "@/components/invoices/PaymentsPage";
import type { RawSearchParams } from "@/lib/listParams";

// Cobros: lista, ?id= la ficha (complemento de pago) y ?view_type=form el registro de uno nuevo.
export default function PagePayments({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <PaymentsPage searchParams={searchParams} />;
}
