import FleetPage from "@/components/fleet/FleetPage";
import type { RawSearchParams } from "@/lib/listParams";

// Flota · Remolques: lista, ?id= la ficha y ?view_type=form el alta.
export default function PageFleetTrailers({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <FleetPage kind="trailers" searchParams={searchParams} />;
}
