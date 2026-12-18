import { Suspense } from "react";
import { findMyAbsenceAct } from "@/app/actions/portal-actions";
import MyAbsenceAct from "@/components/portal/MyAbsenceAct";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function MyAbsenceActView({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, getCurrentPerson()]);
  const [res, timeZone] = await Promise.all([findMyAbsenceAct(id), portalTimeZone(me)]);
  // 404 si la persona no está en esa acta
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return <MyAbsenceAct key={res.data.id} initial={res.data} timeZone={timeZone} />;
}

// Se sirve en <slug>.<dominio>/app/me/absence-acts/<id> por el rewrite de proxy.ts (aquí lleva el aviso de la campana)
export default function PageMyAbsenceAct({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando acta..." />}>
      <MyAbsenceActView params={params} />
    </Suspense>
  );
}
