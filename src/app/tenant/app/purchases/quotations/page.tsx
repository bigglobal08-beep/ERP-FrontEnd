import { Suspense } from "react";
import PurchasesPage from "@/components/purchases/PurchasesPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Cotizaciones de compra (borrador y enviadas). La ficha y el alta viven en la misma página.
export default function PageQuotations({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando cotizaciones..." />}>
      <PurchasesPage view="quotations" searchParams={searchParams} />
    </Suspense>
  );
}
