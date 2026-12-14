import { Suspense } from "react";
import PurchaseDocsPage from "@/components/purchases/PurchaseDocsPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Documentos de inventario de Compras ligados a la orden: lista y detalle en la misma página
export default function PageReturns({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando devoluciones..." />}>
      <PurchaseDocsPage kind="returns" searchParams={searchParams} />
    </Suspense>
  );
}
