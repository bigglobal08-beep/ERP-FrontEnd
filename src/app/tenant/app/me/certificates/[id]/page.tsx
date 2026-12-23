import { notFound } from "next/navigation";

// CONSTANCIAS OCULTAS: por ahora no se usan. Para regresarlas, borra este bloque y descomenta el código de abajo
export default function PageMyCertificate() {
  notFound();
}

// import { Suspense } from "react";
// import { findMyCertificate } from "@/app/actions/portal-actions";
// import MyCertificate from "@/components/portal/MyCertificate";
// import LoadingPage from "@/components/ui/LoadingPage";
// import StateMessage from "@/components/ui/StateMessage";
// import { portalTimeZone } from "@/lib/portal/timeZone";
// import { getCurrentPerson } from "@/lib/tenantSession";
//
// async function MyCertificateView({ params }: { params: Promise<{ id: string }> }) {
//   const [{ id }, me] = await Promise.all([params, getCurrentPerson()]);
//   const [res, timeZone] = await Promise.all([findMyCertificate(id), portalTimeZone(me)]);
//   // 404 si la persona no está en esa constancia
//   if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
//   return <MyCertificate key={res.data.id} initial={res.data} timeZone={timeZone} />;
// }
//
// // Se sirve en <slug>.<dominio>/app/me/certificates/<id> por el rewrite de proxy.ts (aquí lleva el aviso de la campana)
// export default function PageMyCertificate({ params }: { params: Promise<{ id: string }> }) {
//   return (
//     <Suspense fallback={<LoadingPage message="Cargando constancia..." />}>
//       <MyCertificateView params={params} />
//     </Suspense>
//   );
// }
