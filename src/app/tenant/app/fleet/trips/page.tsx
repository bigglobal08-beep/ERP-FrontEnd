import TripsPage from "@/components/fleet/trips/TripsPage";
import type { RawSearchParams } from "@/lib/listParams";

// Flota · Viajes (Carta Porte): lista, ?id= la ficha y ?view_type=form el alta o la edición.
export default function PageFleetTrips({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <TripsPage searchParams={searchParams} />;
}
