import Link from "next/link";
import { fetchDriverUsers, fetchFleet, fetchFleetCatalogs, fetchFleetOptions, fetchFleetSettings, findFleet } from "@/app/actions/fleet-actions";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { FLEET_STATUS_BADGE, FLEET_STATUS_LABELS, fleetTitle, type FleetKind } from "@/lib/fleet/interface";
import { FLEET_PATHS, FLEET_PERMISSIONS, FLEET_REQUIRED_MODULES, FLEET_TEXTS } from "@/lib/fleet/routes";
import { allValues, listHref, parseListOrder, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import FleetForm from "./FleetForm";
import FleetList from "./FleetList";

const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);

/** Vehículos, remolques o choferes: lista; ?id= la ficha; ?view_type=form el alta. */
export default async function FleetPage({ kind, searchParams }: { kind: FleetKind; searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules, branches, currentBranchId }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!FLEET_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Flota. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const texts = FLEET_TEXTS[kind];
  const access = moduleAccess(user, FLEET_PERMISSIONS[kind]);
  if (!access.read) return <StateMessage variant="forbidden" message={`No tienes permiso para ver ${texts.many}.`} />;
  const can = {
    create: !!access.create,
    update: !!access.update,
    pause: canOperate(access, kind === "drivers" ? "suspend" : "maintenance", "update"),
    retire: canOperate(access, "retire", "update"),
    import: canOperate(access, "import", "create") && !!access.update,
  };
  const branchOptions = branches.map((branch) => ({ value: branch.id, label: branch.name }));
  const { id, page, limit, search } = parseListParams(params);
  const crumbs = (last: string) => (
    <div className="breadcrumbs mb-2 text-sm">
      <ul>
        <li>
          <Link href={listHref(FLEET_PATHS[kind], params, { id: null, view_type: null })}>{texts.title}</Link>
        </li>
        <li>{last}</li>
      </ul>
    </div>
  );

  if (id || params.view_type === "form") {
    const [catalogs, settings, drivers, trailers, users, found] = await Promise.all([
      fetchFleetCatalogs(),
      fetchFleetSettings(),
      kind === "vehicles" ? fetchFleetOptions("drivers") : null,
      kind === "vehicles" ? fetchFleetOptions("trailers") : null,
      kind === "drivers" ? fetchDriverUsers() : null,
      id ? findFleet(kind, id) : null,
    ]);
    if (!catalogs.success || !catalogs.data) return <StateMessage variant="error" message={catalogs.message} />;
    if (found && (!found.success || !found.data)) return <StateMessage variant="error" message={found.message} />;
    const record = found?.data ?? undefined;
    if (!record && !can.create) return <StateMessage variant="forbidden" message={`No tienes permiso para dar de alta ${texts.many}.`} />;
    return (
      <PendingNavigationRoot>
        {crumbs(record ? record.code : "Nuevo")}
        <PageTitle title={record ? fleetTitle(kind, record) : `Nuevo ${texts.one.toLowerCase()}`}>
          {record && (
            <>
              <span className="badge badge-ghost badge-sm">{record.code}</span>
              <span className={`badge badge-soft badge-sm ${FLEET_STATUS_BADGE[record.status]}`}>{FLEET_STATUS_LABELS[record.status]}</span>
            </>
          )}
        </PageTitle>
        <PendingSwap skeleton={<FormSkeleton />}>
          <FleetForm
            key={record?.updatedAt ?? "new"}
            kind={kind}
            record={record}
            can={can}
            catalogs={catalogs.data}
            drivers={drivers?.data ?? []}
            trailers={trailers?.data ?? []}
            users={users?.data ?? []}
            branches={branchOptions}
            defaultBranchId={currentBranchId ?? branchOptions[0]?.value ?? ""}
            autoCode={settings.data?.autoCode ?? true}
            prefix={settings.data?.prefixes[kind] ?? ""}
          />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  const one = (key: string) => allValues(params, key)[0];
  const status = one("status");
  const expiring = one("expiring");
  const ownership = one("ownership");
  const external = one("external");
  const [res, catalogs] = await Promise.all([
    fetchFleet(kind, {
      page,
      limit,
      search,
      order: parseListOrder(params),
      branchId: isId(one("branchId")) ? one("branchId") : undefined,
      status: status === "active" || status === "maintenance" || status === "suspended" || status === "retired" ? status : undefined,
      expiring: expiring === "soon" || expiring === "expired" ? expiring : undefined,
      ...(kind === "vehicles" && {
        ownership: ownership === "own" || ownership === "leased" ? ownership : undefined,
        vehicleConfig: one("vehicleConfig") || undefined,
      }),
      ...(kind === "drivers" && { external: external === "true" ? true : external === "false" ? false : undefined }),
    }),
    kind === "vehicles" ? fetchFleetCatalogs() : null,
  ]);
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <PendingNavigationRoot>
      <FleetList
        kind={kind}
        records={res.data ?? []}
        total={res.total ?? 0}
        page={res.page ?? page}
        limit={res.limit ?? limit}
        branches={branchOptions}
        vehicleConfigs={catalogs?.data?.vehicleConfigs ?? []}
        can={can}
      />
    </PendingNavigationRoot>
  );
}
