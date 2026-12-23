"use client";

import StageTabs from "@/components/ui/documents/StageTabs";
import type { StageCounts } from "@/lib/documents/stages";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import SortableHeader from "@/components/ui/list/SortableHeader";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { FLEET_TRIPS_PATH, formatDay, formatKg, newTripHref, TRIP_STATUS_BADGE, TRIP_STATUS_LABELS, type ITrip, type TripStatus } from "@/lib/fleet/trips";
import { listHref } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";

/** Lista de viajes: folio, fecha, vehículo, chofer, destinatarios, carga y estado. */
export default function TripList({
  trips,
  total,
  counts,
  page,
  limit,
  branches,
  canCreate,
}: {
  trips: ITrip[];
  total: number;
  // Números de las pestañas por etapa
  counts: StageCounts;
  page: number;
  limit: number;
  branches: { value: string; label: string }[];
  canCreate: boolean;
}) {
  const searchParams = useSearchParams();
  const filterGroups: FilterGroup[] = [
    { key: "branchId", label: "Sucursal", options: branches },
    {
      key: "status",
      label: "Estado",
      options: (Object.keys(TRIP_STATUS_LABELS) as TripStatus[]).map((value) => ({ value, label: TRIP_STATUS_LABELS[value] })),
    },
  ];
  return (
    <ListLayout>
      <PageTitle title="Viajes" />
      <StageTabs list="fleet-trips" counts={counts} />
      <ListToolbar
        createLabel="Nuevo"
        createHref={canCreate ? newTripHref() : undefined}
        filterGroups={filterGroups}
        searchPlaceholder="Buscar por folio del viaje, envío, traspaso o destinatario..."
      />
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton columns={8} />}>
          {!trips.length ? (
            <StateMessage message="Sin viajes." />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    <SortableHeader field="folio" label="Folio" />
                    <SortableHeader field="plannedDate" label="Salida" />
                    <th>Vehículo</th>
                    <th>Chofer</th>
                    <th>Destinatarios</th>
                    <th className="text-right">Cargas</th>
                    <th className="text-right">Peso</th>
                    <SortableHeader field="status" label="Estado" />
                  </tr>
                </thead>
                <tbody>
                  {trips.map((trip) => (
                    <tr key={trip.id} className={`hover:bg-base-200 ${trip.status === "cancelled" ? "opacity-60" : ""}`}>
                      <td className="whitespace-nowrap">
                        <Link href={listHref(FLEET_TRIPS_PATH, searchParams, { id: trip.id })} className="link link-hover font-mono text-sm">
                          {trip.folio}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap">{formatDay(trip.plannedDate)}</td>
                      <td className="text-sm">{trip.vehicleLabel ?? "-"}</td>
                      <td className="text-sm">{trip.driverName ?? "-"}</td>
                      <td className="max-w-72 truncate text-sm" title={trip.recipients.join(", ")}>
                        {trip.recipients.join(", ") || "-"}
                      </td>
                      <td className="text-right">{trip.cargoCount}</td>
                      <td className="text-right whitespace-nowrap">{formatKg(trip.totalWeightKg)}</td>
                      <td>
                        <span className={`badge badge-soft badge-sm ${TRIP_STATUS_BADGE[trip.status]}`}>{TRIP_STATUS_LABELS[trip.status]}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PendingSwap>
      </ListBody>
      <Pagination page={page} limit={limit} total={total} />
    </ListLayout>
  );
}
