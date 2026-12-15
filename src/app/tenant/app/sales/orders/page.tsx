import { Suspense } from "react";
import SalesPage from "@/components/sales/SalesPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Pedidos de venta (confirmados, facturados parcial y facturados).
export default function PageSaleOrders({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando pedidos..." />}>
      <SalesPage view="orders" searchParams={searchParams} />
    </Suspense>
  );
}
