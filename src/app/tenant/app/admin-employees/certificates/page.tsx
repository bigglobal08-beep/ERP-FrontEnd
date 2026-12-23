import { notFound } from "next/navigation";

// CONSTANCIAS OCULTAS: por ahora no se usan. Para regresarlas, borra este bloque y descomenta el código de abajo
export default function PageCertificates() {
  notFound();
}

// import { Suspense } from "react";
// import { fetchCertificates } from "@/app/actions/certificates-actions";
// import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
// import CertificatesScreen from "@/components/adminEmployees/certificates/CertificatesScreen";
// import LoadingPage from "@/components/ui/LoadingPage";
// import StateMessage from "@/components/ui/StateMessage";
// import { certificatesConfig } from "@/lib/adminEmployees/actSettings";
// import { todayIn } from "@/lib/adminEmployees/attendance";
// import {
//   CERTIFICATE_SANCTIONS,
//   CERTIFICATE_STATUSES,
//   type CertificateSanction,
//   type CertificateStatus,
// } from "@/lib/adminEmployees/certificates";
// import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
// import { parsePermitFilters } from "@/lib/adminEmployees/permitParams";
// import { CERTIFICATES_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
// import { parseListParams, type RawSearchParams } from "@/lib/listParams";
// import { moduleAccess } from "@/lib/tenantAuth/access";
// import { getCurrentTenantUser } from "@/lib/tenantSession";
//
// const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// // Valores fuera del catálogo se ignoran
// const oneOf = <T extends string>(values: readonly T[], value: string | undefined) =>
//   value && (values as readonly string[]).includes(value) ? (value as T) : undefined;
//
// async function CertificatesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
//   const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
//   if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
//     return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Administración de empleados." />;
//   }
//   // Permisos de la sección (el dueño todo; el back también lo valida)
//   const access = moduleAccess(user, CERTIFICATES_PERMISSION);
//   if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver las constancias." />;
//
//   const { page, limit } = parseListParams(params);
//   // Mismos filtros de la URL que Permisos (fechas, empleado y departamento), más sanción y estado
//   const { from, to, employeeId, departmentId } = parsePermitFilters(params);
//   const sanction = oneOf<CertificateSanction>(CERTIFICATE_SANCTIONS, first(params.sanction));
//   const status = oneOf<CertificateStatus>(CERTIFICATE_STATUSES, first(params.status));
//   const [list, options, config, timeZone] = await Promise.all([
//     fetchCertificates({ page, limit, from, to, employeeId, departmentId, sanction, status }),
//     // Catálogo del filtro de departamento: pide permiso de ver Empleados; sin él, ese filtro no se muestra
//     fetchEmployeeFormOptions(),
//     access.create ? certificatesConfig() : null,
//     companyTimeZone(),
//   ]);
//
//   return (
//     <CertificatesScreen
//       certificates={list.data ?? []}
//       total={list.total ?? 0}
//       page={list.page ?? page}
//       limit={list.limit ?? limit}
//       error={list.success ? null : list.message}
//       departments={options.success ? (options.data?.departments ?? []) : []}
//       canCreate={access.create}
//       config={config}
//       today={todayIn(timeZone)}
//       timeZone={timeZone}
//     />
//   );
// }
//
// // Se sirve en <slug>.<dominio>/app/admin-employees/certificates por el rewrite de proxy.ts
// export default function PageCertificates({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
//   return (
//     <Suspense fallback={<LoadingPage message="Cargando constancias..." />}>
//       <CertificatesView searchParams={searchParams} />
//     </Suspense>
//   );
// }
