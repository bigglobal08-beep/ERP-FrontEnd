import { Suspense } from "react";
import { fetchPermitsToSign, findMyPermit } from "@/app/actions/portal-actions";
import ToSignScreen from "@/components/portal/ToSignScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import type { RawSearchParams } from "@/lib/listParams";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function ToSignView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, me] = await Promise.all([searchParams, getCurrentPerson()]);
  const { open } = parsePermitFilters(params);
  const [list, opened, timeZone] = await Promise.all([
    fetchPermitsToSign(),
    open ? findMyPermit(open) : null,
    portalTimeZone(me),
  ]);

  return (
    <ToSignScreen
      // Abrir otro permiso desde la campana vuelve a montar la pantalla con ese permiso abierto
      key={open ?? ""}
      permits={list.data ?? []}
      error={list.success ? null : list.message}
      timeZone={timeZone}
      opened={opened?.success ? (opened.data ?? null) : null}
      openError={opened && !opened.success ? opened.message : null}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/me/to-sign por el rewrite de proxy.ts
export default function PageToSign({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando permisos por firmar..." />}>
      <ToSignView searchParams={searchParams} />
    </Suspense>
  );
}
