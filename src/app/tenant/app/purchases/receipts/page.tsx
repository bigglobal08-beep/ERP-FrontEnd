import { Suspense } from "react";
import PurchaseDocsPage from "@/components/purchases/PurchaseDocsPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Documentos de inventario de Compras ligados a la orden: lista y detalle en la misma página
export default function PageReceipts({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando recepciones..." />}>
      <PurchaseDocsPage kind="receipts" searchParams={searchParams} />
    </Suspense>
  );
}
