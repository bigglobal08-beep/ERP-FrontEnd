import { notFound } from "next/navigation";

// CONSTANCIAS OCULTAS: por ahora no se usan. Para regresarlas, borra este bloque y descomenta el código de abajo
export default function PageCertificate() {
  notFound();
}

// import { Suspense } from "react";
// import { findCertificate } from "@/app/actions/certificates-actions";
// import CertificateDetail from "@/components/adminEmployees/certificates/CertificateDetail";
// import LoadingPage from "@/components/ui/LoadingPage";
// import StateMessage from "@/components/ui/StateMessage";
// import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
// import { CERTIFICATES_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
// import { moduleAccess } from "@/lib/tenantAuth/access";
// import { getCurrentTenantUser } from "@/lib/tenantSession";
//
// async function CertificateView({ params }: { params: Promise<{ id: string }> }) {
//   const [{ id }, { user, modules }] = await Promise.all([params, getCurrentTenantUser()]);
//   if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
//     return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Administración de empleados." />;
//   }
//   const access = moduleAccess(user, CERTIFICATES_PERMISSION);
//   if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las constancias." />;
//
//   const [res, timeZone] = await Promise.all([findCertificate(id), companyTimeZone()]);
//   if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
//   return <CertificateDetail key={res.data.id} initial={res.data} access={access} timeZone={timeZone} />;
// }
//
// // Se sirve en <slug>.<dominio>/app/admin-employees/certificates/<id> por el rewrite de proxy.ts
// export default function PageCertificate({ params }: { params: Promise<{ id: string }> }) {
//   return (
//     <Suspense fallback={<LoadingPage message="Cargando constancia..." />}>
//       <CertificateView params={params} />
//     </Suspense>
//   );
// }
