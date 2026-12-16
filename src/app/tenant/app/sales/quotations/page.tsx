import { Suspense } from "react";
import SalesPage from "@/components/sales/SalesPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Cotizaciones de venta (borrador y enviadas). La ficha y el alta viven en la misma página.
export default function PageSaleQuotations({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando cotizaciones..." />}>
      <SalesPage view="quotations" searchParams={searchParams} />
    </Suspense>
  );
}
