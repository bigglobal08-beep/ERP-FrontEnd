import { Suspense } from "react";
import { fetchMyPermits, fetchPortalPermitTypes, findMyPermit } from "@/app/actions/portal-actions";
import MyPermitsScreen from "@/components/portal/MyPermitsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import { todayIn } from "@/lib/adminEmployees/attendance";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function MyPermitsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, me] = await Promise.all([searchParams, getCurrentPerson()]);
  const { page, limit } = parseListParams(params);
  const { from, to, typeId, mode, status, open } = parsePermitFilters(params);

  const [list, types, opened, timeZone] = await Promise.all([
    fetchMyPermits({ page, limit, from, to, typeId, mode, status }),
    fetchPortalPermitTypes(),
    open ? findMyPermit(open) : null,
    portalTimeZone(me),
  ]);

  return (
    <MyPermitsScreen
      // Abrir otro permiso desde la campana vuelve a montar la pantalla con ese permiso abierto
      key={open ?? ""}
      permits={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      types={types.data ?? []}
      typesError={types.success ? null : types.message}
      today={todayIn(timeZone)}
      timeZone={timeZone}
      opened={opened?.success ? (opened.data ?? null) : null}
      openError={opened && !opened.success ? opened.message : null}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/me/permits por el rewrite de proxy.ts
export default function PageMyPermits({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando tus permisos..." />}>
      <MyPermitsView searchParams={searchParams} />
    </Suspense>
  );
}
