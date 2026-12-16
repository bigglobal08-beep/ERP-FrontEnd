import { Suspense } from "react";
import { fetchPermitsToSign, fetchVacationsToSign, findMyPermit, findMyVacation } from "@/app/actions/portal-actions";
import ToSignScreen from "@/components/portal/ToSignScreen";
import ToSignTabs from "@/components/portal/ToSignTabs";
import VacationsToSign from "@/components/portal/VacationsToSign";
import LoadingPage from "@/components/ui/LoadingPage";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import type { RawSearchParams } from "@/lib/listParams";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function ToSignView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, me] = await Promise.all([searchParams, getCurrentPerson()]);
  const { open } = parsePermitFilters(params);
  // ?ref=vacation: el aviso de la campana es de unas vacaciones (si no, de un permiso)
  const ref = Array.isArray(params.ref) ? params.ref[0] : params.ref;
  const isVacation = ref === "vacation";
  const [permits, vacations, openedPermit, openedVacation, timeZone] = await Promise.all([
    fetchPermitsToSign(),
    fetchVacationsToSign(),
    open && !isVacation ? findMyPermit(open) : null,
    open && isVacation ? findMyVacation(open) : null,
    portalTimeZone(me),
  ]);

  return (
    <ToSignTabs
      // Abrir otro aviso desde la campana vuelve a montar la pantalla con esa pestaña y ese registro abiertos
      key={`${ref ?? ""}-${open ?? ""}`}
      initial={isVacation ? "vacations" : "permits"}
      counts={{ permits: permits.data?.length ?? 0, vacations: vacations.data?.length ?? 0 }}
      permits={
        <ToSignScreen
          permits={permits.data ?? []}
          error={permits.success ? null : permits.message}
          timeZone={timeZone}
          opened={openedPermit?.success ? (openedPermit.data ?? null) : null}
          openError={openedPermit && !openedPermit.success ? openedPermit.message : null}
        />
      }
      vacations={
        <VacationsToSign
          vacations={vacations.data ?? []}
          error={vacations.success ? null : vacations.message}
          timeZone={timeZone}
          opened={openedVacation?.success ? (openedVacation.data ?? null) : null}
          openError={openedVacation && !openedVacation.success ? openedVacation.message : null}
        />
      }
    />
  );
}

// Se sirve en <slug>.<dominio>/app/me/to-sign por el rewrite de proxy.ts
export default function PageToSign({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando lo que tienes por firmar..." />}>
      <ToSignView searchParams={searchParams} />
    </Suspense>
  );
}
