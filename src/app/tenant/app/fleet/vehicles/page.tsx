import FleetPage from "@/components/fleet/FleetPage";
import type { RawSearchParams } from "@/lib/listParams";

// Flota · Vehículos: lista, ?id= la ficha y ?view_type=form el alta.
export default function PageFleetVehicles({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <FleetPage kind="vehicles" searchParams={searchParams} />;
}
