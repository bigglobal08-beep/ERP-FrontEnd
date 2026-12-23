import { Suspense } from "react";
import {
  fetchAbsenceActsToSign,
  // fetchCertificatesToSign, // CONSTANCIAS OCULTAS
  fetchDeviceWaiversToSign,
  fetchOvertimeToSign,
  fetchPenaltiesToSign,
  fetchPermitsToSign,
  fetchVacationsToSign,
  findMyOvertime,
  findMyPermit,
  findMyVacation,
} from "@/app/actions/portal-actions";
import AbsenceActsToSign from "@/components/portal/AbsenceActsToSign";
// CONSTANCIAS OCULTAS
// import CertificatesToSign from "@/components/portal/CertificatesToSign";
import DeviceWaiversToSign from "@/components/portal/DeviceWaiversToSign";
import OvertimeToSign from "@/components/portal/OvertimeToSign";
import PenaltiesToSign from "@/components/portal/PenaltiesToSign";
import ToSignScreen from "@/components/portal/ToSignScreen";
import ToSignTabs, { type ToSignTab } from "@/components/portal/ToSignTabs";
import VacationsToSign from "@/components/portal/VacationsToSign";
import LoadingPage from "@/components/ui/LoadingPage";
import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
import type { RawSearchParams } from "@/lib/listParams";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function ToSignView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, me] = await Promise.all([searchParams, getCurrentPerson()]);
  const { open } = parsePermitFilters(params);
  // ?ref=vacation u overtime: el aviso de la campana es de unas vacaciones o de horas extras (si no, de un permiso)
  const ref = Array.isArray(params.ref) ? params.ref[0] : params.ref;
  // ?ref=absenceAct, penalty, certificate y deviceWaiver solo eligen la pestaña (se abren en su propia página o se firman ahí)
  const tab: ToSignTab =
    ref === "vacation" ? "vacations" : ref === "overtime" ? "overtime" : ref === "absenceAct" ? "absenceActs" : ref === "penalty" ? "penalties" : /* ref === "certificate" ? "certificates" : */ ref === "deviceWaiver" ? "deviceWaivers" : "permits";
  const [permits, vacations, overtime, acts, penalties, /* certificates, */ waivers, openedPermit, openedVacation, openedOvertime, timeZone] = await Promise.all([
    fetchPermitsToSign(),
    fetchVacationsToSign(),
    fetchOvertimeToSign(),
    fetchAbsenceActsToSign(),
    fetchPenaltiesToSign(),
    // fetchCertificatesToSign(),
    fetchDeviceWaiversToSign(),
    open && tab === "permits" ? findMyPermit(open) : null,
    open && tab === "vacations" ? findMyVacation(open) : null,
    open && tab === "overtime" ? findMyOvertime(open) : null,
    portalTimeZone(me),
  ]);

  return (
    <ToSignTabs
      // Abrir otro aviso desde la campana vuelve a montar la pantalla con esa pestaña y ese registro abiertos
      key={`${ref ?? ""}-${open ?? ""}`}
      initial={tab}
      counts={{
        permits: permits.data?.length ?? 0,
        vacations: vacations.data?.length ?? 0,
        overtime: overtime.data?.length ?? 0,
        absenceActs: acts.data?.length ?? 0,
        penalties: penalties.data?.length ?? 0,
        // certificates: certificates.data?.length ?? 0,
        deviceWaivers: waivers.data?.length ?? 0,
      }}
      panes={{
        permits: (
          <ToSignScreen
            permits={permits.data ?? []}
            error={permits.success ? null : permits.message}
            timeZone={timeZone}
            opened={openedPermit?.success ? (openedPermit.data ?? null) : null}
            openError={openedPermit && !openedPermit.success ? openedPermit.message : null}
          />
        ),
        vacations: (
          <VacationsToSign
            vacations={vacations.data ?? []}
            error={vacations.success ? null : vacations.message}
            timeZone={timeZone}
            opened={openedVacation?.success ? (openedVacation.data ?? null) : null}
            openError={openedVacation && !openedVacation.success ? openedVacation.message : null}
          />
        ),
        overtime: (
          <OvertimeToSign
            overtime={overtime.data ?? []}
            error={overtime.success ? null : overtime.message}
            timeZone={timeZone}
            opened={openedOvertime?.success ? (openedOvertime.data ?? null) : null}
            openError={openedOvertime && !openedOvertime.success ? openedOvertime.message : null}
          />
        ),
        absenceActs: <AbsenceActsToSign acts={acts.data ?? []} error={acts.success ? null : acts.message} />,
        penalties: <PenaltiesToSign penalties={penalties.data ?? []} error={penalties.success ? null : penalties.message} />,
        // certificates: <CertificatesToSign certificates={certificates.data ?? []} error={certificates.success ? null : certificates.message} />,
        deviceWaivers: <DeviceWaiversToSign waivers={waivers.data ?? []} error={waivers.success ? null : waivers.message} />,
      }}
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
