import FleetPage from "@/components/fleet/FleetPage";
import type { RawSearchParams } from "@/lib/listParams";

// Flota · Choferes: lista, ?id= la ficha y ?view_type=form el alta.
export default function PageFleetDrivers({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <FleetPage kind="drivers" searchParams={searchParams} />;
}
