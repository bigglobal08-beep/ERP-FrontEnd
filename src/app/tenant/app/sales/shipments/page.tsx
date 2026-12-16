import { Suspense } from "react";
import ShipmentsPage from "@/components/sales/ShipmentsPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Surtido y envíos: Por surtir, envíos en proceso y la ficha de cada envío (?id=).
export default function PageSaleShipments({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando surtido y envíos..." />}>
      <ShipmentsPage searchParams={searchParams} />
    </Suspense>
  );
}
