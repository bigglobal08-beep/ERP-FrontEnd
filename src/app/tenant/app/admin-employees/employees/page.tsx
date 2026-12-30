import Link from "next/link";
import { Suspense } from "react";
import {
  fetchEmployeeFormOptions,
  fetchEmployees,
  fetchHierarchy,
  fetchUserOptions,
  findEmployeeById,
} from "@/app/actions/employees-actions";
import EmployeeActions, { EmployeeHistory, NoNipAlert } from "@/components/adminEmployees/employees/EmployeeActions";
import EmployeeForm from "@/components/adminEmployees/employees/EmployeeForm";
import VacationBalanceButton from "@/components/adminEmployees/vacations/EmployeeVacationBalance";
import EmployeesList, { EmployeeStatusBadge, NoNipBadge, NoScheduleBadge } from "@/components/adminEmployees/employees/EmployeesList";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PersonAvatar from "@/components/ui/PersonAvatar";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { fetchEmployeeDocs } from "@/app/actions/records-actions";
import { fetchShifts } from "@/app/actions/employee-settings-actions";
import type { ScheduleShiftOption } from "@/components/adminEmployees/schedules/SchedulePicker";
import {
  DEFAULT_HIERARCHY,
  EMPLOYEE_LIST_ROLE_OPTIONS,
  GENDER_OPTIONS,
  type EmployeeStatus,
  type IEmployeeFormOptions,
} from "@/lib/adminEmployees/interface";
import {
  ABSENCE_ACTS_PERMISSION,
  // CERTIFICATES_PERMISSION,
  EMPLOYEE_CONFIG_PERMISSION,
  EMPLOYEES_MODULE,
  EMPLOYEES_PATH,
  EMPLOYEES_PERMISSION,
  PENALTIES_PERMISSION,
  VACATIONS_PERMISSION,
  WAGES_PERMISSION,
} from "@/lib/adminEmployees/routes";
import { todayIn } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { RECORDS_PERMISSION } from "@/lib/adminEmployees/records";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { listHref, parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const EMPTY_OPTIONS: IEmployeeFormOptions = { departments: [], positions: [], shifts: [], branches: [] };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Estado de la lista: Activos por defecto; "all" = todos
const parseStatus = (value: string | undefined): EmployeeStatus | undefined =>
  value === "all" ? undefined : value === "terminated" ? "terminated" : "active";

// Sexo y rol: solo valores de la lista (uno desconocido en la URL se ignora en vez de provocar un 400)
const pick = <T extends string>(options: { value: T }[], value: string | undefined): T | undefined =>
  options.find((option) => option.value === value)?.value;

const Breadcrumbs = ({ current, params = {} }: { current: string; params?: RawSearchParams }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li><Link href={listHref(EMPLOYEES_PATH, params)}>Empleados</Link></li>
      <li>{current}</li>
    </ul>
  </div>
);

async function EmployeesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  // Permisos de quien entra en Empleados (el dueño todo; el back también lo valida). No hay eliminar
  const access = moduleAccess(user, EMPLOYEES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los empleados." />;
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const { id, page, limit, search } = parseListParams(params);
  const isNew = !id && params.view_type === "form";

  if (id || isNew) {
    if (isNew && !access.create) return <StateMessage variant="forbidden" message="No tienes permiso para dar de alta empleados." />;
    // Sin permiso para ver el usuario ligado no se piden los usuarios
    const withUsers = access.fields.userId !== "hidden";
    // Expediente (pestaña Documentos): su propia sección de permisos; sin leerla no se pide
    const recordsAccess = moduleAccess(user, RECORDS_PERMISSION);
    const withRecords = !!id && recordsAccess.read;
    // Los días de cada turno (para verlos al elegirlo y "Partir de un turno") vienen de la Configuración: sin
    // permiso de verla solo se tienen los nombres de form-options
    const withShiftDays = access.fields.shiftId !== "hidden" && moduleAccess(user, EMPLOYEE_CONFIG_PERMISSION).read;
    const [detail, optionsRes, usersRes, docs, timeZone, shiftsRes, hierarchy] = await Promise.all([
      id ? findEmployeeById(id) : null,
      fetchEmployeeFormOptions(),
      withUsers ? fetchUserOptions() : null,
      withRecords ? fetchEmployeeDocs(id) : null,
      companyTimeZone(),
      withShiftDays ? fetchShifts({ active: true }) : null,
      fetchHierarchy(),
    ]);
    const options = optionsRes.success ? (optionsRes.data ?? EMPTY_OPTIONS) : EMPTY_OPTIONS;
    const users = usersRes?.success ? (usersRes.data ?? []) : null;
    const scheduleShifts: ScheduleShiftOption[] = shiftsRes?.success
      ? (shiftsRes.data ?? []).map((shift) => ({ id: shift.id, name: shift.name, days: shift.days }))
      : options.shifts;
    const formProps = {
      options,
      users,
      withBranches,
      fieldAccess: access.fields,
      scheduleShifts,
      today: todayIn(timeZone),
      levels: hierarchy.data?.levels ?? DEFAULT_HIERARCHY,
    };

    if (!detail) {
      return (
        <>
          <Breadcrumbs current="Nuevo" />
          <PageTitle title="Nuevo empleado" />
          {!optionsRes.success && <StateMessage variant="error" message={optionsRes.message} />}
          <EmployeeForm key="new" {...formProps} canEdit />
        </>
      );
    }
    if (!detail.success || !detail.data) return <StateMessage variant="error" message={detail.message} />;
    const employee = detail.data;
    const vacationsAccess = moduleAccess(user, VACATIONS_PERMISSION);
    return (
      <PendingNavigationRoot>
        <Breadcrumbs current={employee.fullName} params={params} />
        <PageTitle title={employee.fullName} avatar={<PersonAvatar name={employee.fullName} photoUrl={employee.photoUrl} size="md" />}>
          <span className="badge badge-ghost badge-sm">#{employee.employeeNumber}</span>
          <EmployeeStatusBadge status={employee.status} />
          <NoNipBadge employee={employee} />
          {access.fields.shiftId !== "hidden" && <NoScheduleBadge employee={employee} />}
          <EmployeeActions employee={employee} canUpdate={access.update} fieldAccess={access.fields} />
          {/* Saldo de vacaciones: su propia sección de permisos; sin leerla no se muestra */}
          {vacationsAccess.read && (
            <VacationBalanceButton
              employeeId={employee.id}
              employeeName={`#${employee.employeeNumber} ${employee.fullName}`}
              canCreate={vacationsAccess.create}
              canDelete={vacationsAccess.delete}
              size="btn-sm"
              label="Vacaciones"
            />
          )}
        </PageTitle>
        <NoNipAlert employee={employee} canUpdate={access.update} fieldAccess={access.fields} />
        <PendingSwap skeleton={<FormSkeleton fields={6} tabs={4} />}>
          {/* Con ?tab= en la llave: un aviso de la campana abre Documentos aunque la ficha ya esté abierta */}
          <EmployeeForm
            key={`${employee.updatedAt}-${first(params.tab) ?? ""}`}
            employee={employee}
            {...formProps}
            canEdit={access.update}
            initialTab={first(params.tab)}
            // "Ver historial" del salario: con permiso de leer Salarios (el campo oculto ya lo quita el formulario)
            wageHistory={moduleAccess(user, WAGES_PERMISSION).read ? { timeZone } : null}
            records={
              docs
                ? {
                    employeeId: employee.id,
                    initial: docs,
                    access: recordsAccess,
                    timeZone,
                    // "Ver acta" en los documentos generados, solo con permiso de ver actas
                    canSeeActs: moduleAccess(user, ABSENCE_ACTS_PERMISSION).read,
                    canSeePenalties: moduleAccess(user, PENALTIES_PERMISSION).read,
                    // CONSTANCIAS OCULTAS: sin "Ver constancia" en los documentos generados
                    // canSeeCertificates: moduleAccess(user, CERTIFICATES_PERMISSION).read,
                  }
                : null
            }
          />
          <EmployeeHistory employee={employee} />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  const departmentId = first(params.departmentId) || undefined;
  const [list, optionsRes, hierarchy] = await Promise.all([
    fetchEmployees({
      page,
      limit,
      search: search || undefined,
      status: parseStatus(first(params.status)),
      departmentId,
      positionId: first(params.positionId) || undefined,
      branchId: first(params.branchId) || undefined,
      gender: pick(GENDER_OPTIONS, first(params.gender)),
      role: pick(EMPLOYEE_LIST_ROLE_OPTIONS, first(params.role)),
      withoutSchedule: first(params.withoutSchedule) === "true" || undefined,
    }),
    fetchEmployeeFormOptions(),
    fetchHierarchy(),
  ]);
  if (!list.success) return <StateMessage variant="error" message={list.message} />;
  return (
    <EmployeesList
      employees={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      options={optionsRes.success ? (optionsRes.data ?? EMPTY_OPTIONS) : EMPTY_OPTIONS}
      levels={hierarchy.data?.levels ?? DEFAULT_HIERARCHY}
      canCreate={access.create}
      withoutSchedule={typeof list.dataExtra?.withoutSchedule === "number" ? list.dataExtra.withoutSchedule : 0}
      // Con el campo Horario oculto, schedule llega en null: no se marca "Sin horario"
      scheduleHidden={access.fields.shiftId === "hidden"}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/employees por el rewrite de proxy.ts
export default function PageEmployees({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando empleados..." />}>
      <EmployeesView searchParams={searchParams} />
    </Suspense>
  );
}
