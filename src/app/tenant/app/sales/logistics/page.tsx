import { Suspense } from "react";
import LogisticsPage from "@/components/logistics/LogisticsPage";
import LoadingPage from "@/components/ui/LoadingPage";
import type { RawSearchParams } from "@/lib/listParams";

// Logística: tablero y lista de entregas y recolecciones, y la ficha de cada visita (?id=).
export default function PageLogistics({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando Logística..." />}>
      <LogisticsPage searchParams={searchParams} />
    </Suspense>
  );
}
