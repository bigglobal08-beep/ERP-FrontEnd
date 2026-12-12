import { Suspense } from "react";
import PurchasesPage from "@/components/purchases/PurchasesPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Órdenes de compra (confirmadas, recibidas parcial y recibidas). Mismo documento que la cotización.
export default function PagePurchaseOrders({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando órdenes de compra..." />}>
      <PurchasesPage view="orders" searchParams={searchParams} />
    </Suspense>
  );
}
