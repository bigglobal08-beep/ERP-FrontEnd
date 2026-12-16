import { Suspense } from "react";
import { fetchMyVacationBalance, fetchMyVacations, findMyVacation } from "@/app/actions/portal-actions";
import MyVacationsScreen from "@/components/portal/MyVacationsScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function MyVacationsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, me] = await Promise.all([searchParams, getCurrentPerson()]);
  const { page, limit } = parseListParams(params);
  // Mismos filtros de la URL que Permisos (fechas, estado y ?open de la campana)
  const { from, to, status, open } = parsePermitFilters(params);

  const [list, balance, opened, timeZone] = await Promise.all([
    fetchMyVacations({ page, limit, from, to, status }),
    fetchMyVacationBalance(),
    open ? findMyVacation(open) : null,
    portalTimeZone(me),
  ]);

  return (
    <MyVacationsScreen
      // Abrir otras vacaciones desde la campana vuelve a montar la pantalla con esas abiertas
      key={open ?? ""}
      vacations={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      balance={balance.success ? (balance.data ?? null) : null}
      balanceError={balance.success ? null : balance.message}
      timeZone={timeZone}
      opened={opened?.success ? (opened.data ?? null) : null}
      openError={opened && !opened.success ? opened.message : null}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/me/vacations por el rewrite de proxy.ts
export default function PageMyVacations({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando tus vacaciones..." />}>
      <MyVacationsView searchParams={searchParams} />
    </Suspense>
  );
}
