import { Suspense } from "react";
import {
  fetchDocumentSettings,
  fetchEmployeeSettings,
  fetchHolidays,
  fetchPayPeriods,
  fetchPermissionTypes,
  fetchShifts,
} from "@/app/actions/employee-settings-actions";
import { fetchFixedBonuses } from "@/app/actions/benefits-actions";
import { fetchEmployeeOptions, findEmployeeById } from "@/app/actions/employees-actions";
import { fetchDocTypes } from "@/app/actions/records-actions";
import { fetchRhEmailSettings } from "@/app/actions/rh-emails-actions";
import EmployeeConfig from "@/components/adminEmployees/config/EmployeeConfig";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { DEFAULT_TIMEZONE, todayIn } from "@/lib/adminEmployees/attendance";
import { FIXED_BONUSES_FIELD } from "@/lib/adminEmployees/benefits";
import { DOCUMENTS_FIELD } from "@/lib/adminEmployees/documentSettings";
import { EMAILS_FIELD } from "@/lib/adminEmployees/rhEmails";
import type { IEmployeeRef, IEmployeeSettings } from "@/lib/adminEmployees/interface";
import { EMPLOYEE_CONFIG_PERMISSION, EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import type { RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Año de la URL; si no viene o no es válido, el back usa el actual (en la zona de la empresa)
const parseYear = (value: string | undefined) => {
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : undefined;
};

/**
 * Nombre y número de los empleados guardados (aprobadores y montos especiales de vales): los activos salen de
 * employees/options (hasta 50) y solo los que falten se piden uno por uno. Si uno no se puede leer (ej. ya no está
 * activo), su selector lo marca como no disponible.
 */
async function approverRefs({ approvers, vouchers }: Pick<IEmployeeSettings, "approvers" | "vouchers">): Promise<IEmployeeRef[]> {
  const ids = new Set<string | null>([
    ...Object.values(approvers ?? {}).flatMap((rule) => [
      rule.dohEmployeeId,
      rule.leadersApproverEmployeeId,
      rule.managementEmployeeId,
      ...rule.alternateEmployeeIds,
    ]),
    ...(vouchers?.employeeAmounts ?? []).map((item) => item.employeeId),
  ]);
  ids.delete(null);
  if (!ids.size) return [];
  const options = await fetchEmployeeOptions();
  const refs = (options.data ?? []).filter((ref) => ids.has(ref.id));
  const missing = [...ids].filter((id): id is string => !!id && !refs.some((ref) => ref.id === id));
  const found = await Promise.all(missing.map((id) => findEmployeeById(id)));
  for (const res of found) {
    if (res.success && res.data) refs.push({ id: res.data.id, employeeNumber: res.data.employeeNumber, name: res.data.fullName });
  }
  return refs;
}

async function EmployeeConfigView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos del usuario en la configuración (el dueño todo; el back también lo valida)
  const access = moduleAccess(user, EMPLOYEE_CONFIG_PERMISSION);
  if (!access.read) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de empleados." />;
  }

  const requestedYear = parseYear(first(params.year));
  // Formatos de incidencias: con el campo documents oculto no se piden (el back responde 403)
  const showDocuments = access.fields[DOCUMENTS_FIELD] !== "hidden";
  // Correos de RH: lo mismo con el campo emails
  const showEmails = access.fields[EMAILS_FIELD] !== "hidden";
  // Bonos fijos: lo mismo con el campo fixedBonuses
  const showFixedBonuses = access.fields[FIXED_BONUSES_FIELD] !== "hidden";
  const [settings, periods, holidays, shifts, permissionTypes, documents, docTypes, fixedBonuses, emails] = await Promise.all([
    fetchEmployeeSettings(),
    fetchPayPeriods(requestedYear),
    fetchHolidays(requestedYear),
    fetchShifts(),
    fetchPermissionTypes(),
    showDocuments ? fetchDocumentSettings() : null,
    fetchDocTypes(),
    showFixedBonuses ? fetchFixedBonuses() : null,
    showEmails ? fetchRhEmailSettings() : null,
  ]);
  if (!settings.success || !settings.data) return <StateMessage variant="error" message={settings.message} />;
  const refs = await approverRefs(settings.data);

  // "Hoy" en la zona de la empresa lo da el back con los periodos
  const today = typeof periods.dataExtra?.today === "string" ? periods.dataExtra.today : null;
  const currentYear = today ? Number(today.slice(0, 4)) : new Date().getFullYear();
  const year = requestedYear ?? (typeof periods.dataExtra?.year === "number" ? periods.dataExtra.year : currentYear);

  return (
    <EmployeeConfig
      settings={settings.data}
      periods={periods}
      holidays={holidays}
      shifts={shifts}
      permissionTypes={permissionTypes}
      access={access}
      year={year}
      currentYear={currentYear}
      today={today ?? todayIn(settings.data.general?.timezone || DEFAULT_TIMEZONE)}
      initialTab={first(params.tab)}
      approverRefs={refs}
      documents={documents}
      docTypes={docTypes}
      fixedBonuses={fixedBonuses}
      emails={emails}
      userEmail={user.email}
      isOwner={user.role === "owner"}
    />
  );
}

export default function PageEmployeeConfig({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <>
      <PageTitle title="Configuración" />
      <Suspense fallback={<LoadingPage message="Cargando configuración..." />}>
        <EmployeeConfigView searchParams={searchParams} />
      </Suspense>
    </>
  );
}
