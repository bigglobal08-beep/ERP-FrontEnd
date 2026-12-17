import { Suspense } from "react";
import { fetchMyOvertime, fetchOvertimeTeam, findMyOvertime } from "@/app/actions/portal-actions";
import MyOvertimeScreen from "@/components/portal/MyOvertimeScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function MyOvertimeView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, me] = await Promise.all([searchParams, getCurrentPerson()]);
  const { page, limit } = parseListParams(params);
  // Mismos filtros de la URL que Permisos (fechas, estado y ?open de la campana)
  const { from, to, status, open } = parsePermitFilters(params);

  const [list, team, opened, timeZone] = await Promise.all([
    fetchMyOvertime({ page, limit, from, to, status }),
    // Si falla, solo no se ofrece capturar para el equipo
    fetchOvertimeTeam(),
    open ? findMyOvertime(open) : null,
    portalTimeZone(me),
  ]);

  return (
    <MyOvertimeScreen
      // Abrir otras horas extras desde la campana vuelve a montar la pantalla con esas abiertas
      key={open ?? ""}
      overtime={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      team={team.success ? (team.data ?? []) : []}
      timeZone={timeZone}
      opened={opened?.success ? (opened.data ?? null) : null}
      openError={opened && !opened.success ? opened.message : null}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/me/overtime por el rewrite de proxy.ts
export default function PageMyOvertime({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando tus horas extras..." />}>
      <MyOvertimeView searchParams={searchParams} />
    </Suspense>
  );
}
