import { fetchStageCounts } from "@/app/actions/documents-actions";
import Link from "next/link";
import { fetchAvailableCargo, fetchFleetOptions, fetchFleetSettings, fetchTrips, findTrip } from "@/app/actions/fleet-actions";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { FLEET_REQUIRED_MODULES } from "@/lib/fleet/routes";
import { FLEET_TRIPS_PATH, FLEET_TRIPS_PERMISSION, FLEET_WAYBILLS_PERMISSION, TRIP_STATUS_BADGE, TRIP_STATUS_LABELS, type TripStatus } from "@/lib/fleet/trips";
import { allValues, listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import TripForm from "./TripForm";
import TripList from "./TripList";
import TripView from "./TripView";

const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);
const STATUSES: TripStatus[] = ["draft", "confirmed", "in_route", "finished", "cancelled"];

/** Viajes: lista; ?id= la ficha; ?view_type=form el alta (o la edición con ?id=). */
export default async function TripsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!FLEET_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Flota. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, FLEET_TRIPS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los viajes." />;
  const can = {
    create: !!access.create,
    update: !!access.update,
    confirm: canOperate(access, "confirm", "update"),
    operate: canOperate(access, "operate", "update"),
    cancel: canOperate(access, "cancel", "update"),
  };
  const waybillAccess = moduleAccess(user, FLEET_WAYBILLS_PERMISSION);
  const waybillCan = {
    read: !!waybillAccess.read,
    stamp: canOperate(waybillAccess, "stamp", "update"),
    cancel: canOperate(waybillAccess, "cancel", "update"),
    email: canOperate(waybillAccess, "email", "update"),
  };
  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));
  const { id, page, limit, search } = parseListParams(params);
  const crumbs = (last: string) => (
    <div className="breadcrumbs mb-2 text-sm">
      <ul>
        <li>
          <Link href={listHref(FLEET_TRIPS_PATH, params, { id: null, view_type: null })}>Viajes</Link>
        </li>
        <li>{last}</li>
      </ul>
    </div>
  );

  // Alta o edición
  if (params.view_type === "form") {
    if (!id && !can.create) return <StateMessage variant="forbidden" message="No tienes permiso para armar viajes." />;
    if (id && !can.update) return <StateMessage variant="forbidden" message="No tienes permiso para editar viajes." />;
    const [found, settings, vehicles, drivers, trailers] = await Promise.all([
      id ? findTrip(id) : null,
      fetchFleetSettings(),
      fetchFleetOptions("vehicles"),
      fetchFleetOptions("drivers"),
      fetchFleetOptions("trailers"),
    ]);
    if (found && (!found.success || !found.data)) return <StateMessage variant="error" message={found.message} />;
    if (!settings.success || !settings.data) return <StateMessage variant="error" message={settings.message} />;
    const trip = found?.data ?? undefined;
    if (trip && trip.status !== "draft") return <StateMessage variant="error" message={`El viaje ${trip.folio} ya no está en borrador; regrésalo a borrador para editarlo.`} />;
    const branchId = trip?.branchId ?? currentBranchId ?? branchOptions[0]?.value ?? "";
    const cargo = await fetchAvailableCargo(branchId || undefined);
    if (!cargo.success) return <StateMessage variant="error" message={cargo.message} />;
    return (
      <PendingNavigationRoot>
        {crumbs(trip ? trip.folio : "Nuevo")}
        <PageTitle title={trip ? `Editar viaje ${trip.folio}` : "Nuevo viaje"} />
        <PendingSwap skeleton={<FormSkeleton />}>
          <ResetOnLeave>
            <TripForm
              key={trip?.updatedAt ?? `new-${branchId}`}
              trip={trip}
              available={cargo.data ?? []}
              settings={settings.data.waybill}
              zones={settings.data.waybill.zones}
              vehicles={vehicles.data ?? []}
              drivers={drivers.data ?? []}
              trailers={trailers.data ?? []}
              branches={branchOptions}
              defaultBranchId={branchId}
              preselect={!trip && typeof params.cargo === "string" ? params.cargo : undefined}
            />
          </ResetOnLeave>
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  // Ficha
  if (id) {
    const found = await findTrip(id);
    if (!found.success || !found.data) return <StateMessage variant="error" message={found.message} />;
    const trip = found.data;
    return (
      <PendingNavigationRoot>
        {crumbs(trip.folio)}
        <PageTitle title={`Viaje ${trip.folio}`}>
          <span className={`badge badge-soft badge-sm ${TRIP_STATUS_BADGE[trip.status]}`}>{TRIP_STATUS_LABELS[trip.status]}</span>
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <TripView key={trip.updatedAt} trip={trip} can={can} waybillCan={waybillCan} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  // Lista
  const one = (key: string) => allValues(params, key)[0];
  const status = one("status") as TripStatus | undefined;
  const countsRequest = fetchStageCounts("fleet-trips", isId(one("branchId")) ? one("branchId") : undefined);
  const res = await fetchTrips({
    page,
    limit,
    search,
    order: parseListOrder(params),
    branchId: isId(one("branchId")) ? one("branchId") : undefined,
    status: status && STATUSES.includes(status) ? status : undefined,
  });
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <TripList counts={await countsRequest} trips={res.data ?? []} total={res.total ?? 0} page={res.page ?? page} limit={res.limit ?? limit} branches={branchOptions} canCreate={can.create} />
    </PendingNavigationRoot>
  );
}
