import { Suspense } from "react";
import { findMyPenalty } from "@/app/actions/portal-actions";
import MyPenalty from "@/components/portal/MyPenalty";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function MyPenaltyView({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, getCurrentPerson()]);
  const [res, timeZone] = await Promise.all([findMyPenalty(id), portalTimeZone(me)]);
  // 404 si la persona no está en esa penalización
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return <MyPenalty key={res.data.id} initial={res.data} timeZone={timeZone} />;
}

// Se sirve en <slug>.<dominio>/app/me/penalties/<id> por el rewrite de proxy.ts (aquí lleva el aviso de la campana)
export default function PageMyPenalty({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando penalización..." />}>
      <MyPenaltyView params={params} />
    </Suspense>
  );
}
