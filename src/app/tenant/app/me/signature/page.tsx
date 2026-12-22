import { Suspense } from "react";
import { fetchMySignature } from "@/app/actions/portal-actions";
import MySignature from "@/components/portal/MySignature";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import type { RawSearchParams } from "@/lib/listParams";
import { portalTimeZone } from "@/lib/portal/timeZone";
import { getCurrentPerson } from "@/lib/tenantSession";

// ?back=: de dónde llegó (un acta, penalización o constancia que pedía la firma, o la pestaña Responsivas de Por firmar).
// Solo esas rutas del portal, para no abrir redirecciones
const BACK = /^\/app\/me\/((absence-acts|penalties|certificates)\/[a-f0-9]{24}|to-sign\?ref=deviceWaiver)$/i;

async function MySignatureView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, me] = await Promise.all([searchParams, getCurrentPerson()]);
  const back = Array.isArray(params.back) ? params.back[0] : params.back;
  const [res, timeZone] = await Promise.all([fetchMySignature(), portalTimeZone(me)]);

  return (
    <>
      <PageTitle title="Mi firma" />
      <MySignature
        signature={res.data ?? null}
        error={res.success ? null : res.message}
        timeZone={timeZone}
        backHref={back && BACK.test(back) ? back : null}
      />
    </>
  );
}

// Se sirve en <slug>.<dominio>/app/me/signature por el rewrite de proxy.ts
export default function PageMySignature({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando tu firma..." />}>
      <MySignatureView searchParams={searchParams} />
    </Suspense>
  );
}
