import { Suspense } from "react";
import { fetchMySignature } from "@/app/actions/portal-actions";
import MySignature from "@/components/portal/MySignature";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

async function MySignatureView() {
  const me = await getCurrentPerson();
  const [res, timeZone] = await Promise.all([fetchMySignature(), portalTimeZone(me)]);

  return (
    <>
      <PageTitle title="Mi firma" />
      <MySignature signature={res.data ?? null} error={res.success ? null : res.message} timeZone={timeZone} />
    </>
  );
}

// Se sirve en <slug>.<dominio>/app/me/signature por el rewrite de proxy.ts
export default function PageMySignature() {
  return (
    <Suspense fallback={<LoadingPage message="Cargando tu firma..." />}>
      <MySignatureView />
    </Suspense>
  );
}
