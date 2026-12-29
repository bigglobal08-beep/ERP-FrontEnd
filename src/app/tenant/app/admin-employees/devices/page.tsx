import Link from "next/link";
import { Suspense } from "react";
import { fetchDevices, findDeviceById } from "@/app/actions/devices-actions";
import { fetchEmployeeFormOptions } from "@/app/actions/employees-actions";
import DeviceDetail from "@/components/adminEmployees/devices/DeviceDetail";
import DeviceForm from "@/components/adminEmployees/devices/DeviceForm";
import DevicesList from "@/components/adminEmployees/devices/DevicesList";
import LoadingPage from "@/components/ui/LoadingPage";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import PageTitle from "@/components/ui/PageTitle";
import { FormSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { todayIn } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import { DEVICE_STATUSES, DEVICE_TYPES, type DeviceStatus, type DeviceType } from "@/lib/adminEmployees/devices";
import type { IEmployeeFormOptions } from "@/lib/adminEmployees/interface";
import {
  DEVICE_CREDENTIALS_PERMISSION,
  deviceHref,
  DEVICES_PATH,
  DEVICES_PERMISSION,
  EMPLOYEES_MODULE,
  EMPLOYEES_PERMISSION,
} from "@/lib/adminEmployees/routes";
import { BRANCHES_MODULE } from "@/lib/branches/routes";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

const EMPTY_OPTIONS: IEmployeeFormOptions = { departments: [], positions: [], shifts: [], branches: [] };
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
// Ids de Mongo: uno inválido en la URL se ignora en vez de provocar un 400
const OBJECT_ID = /^[a-f\d]{24}$/i;
const objectId = (value: string | undefined) => (value && OBJECT_ID.test(value) ? value : undefined);
const oneOf = <T extends string>(list: readonly T[], value: string | undefined) =>
  list.includes(value as T) ? (value as T) : undefined;

const Breadcrumbs = ({ current, back }: { current: string; back?: { label: string; href: string } }) => (
  <div className="breadcrumbs mb-2 text-sm">
    <ul>
      <li>
        <Link href={DEVICES_PATH}>Dispositivos</Link>
      </li>
      {back && (
        <li>
          <Link href={back.href}>{back.label}</Link>
        </li>
      )}
      <li>{current}</li>
    </ul>
  </div>
);

async function DevicesView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [params, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!modules.some((module) => module.key === EMPLOYEES_MODULE)) {
    return (
      <StateMessage variant="forbidden" message="No tienes acceso al módulo de Administración de empleados. Pídelo a quien administra los usuarios de tu empresa." />
    );
  }
  const access = moduleAccess(user, DEVICES_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver los dispositivos." />;
  const withBranches = modules.some((module) => module.key === BRANCHES_MODULE);
  const { page, limit, search, id } = parseListParams(params);
  const isForm = first(params.view_type) === "form";

  // Departamentos y sucursales para filtros y asignación: el back los da a quien lee Empleados; sin ese permiso no se muestran
  const optionsRes = !isForm && moduleAccess(user, EMPLOYEES_PERMISSION).read ? await fetchEmployeeFormOptions() : null;
  const options = optionsRes?.success ? (optionsRes.data ?? EMPTY_OPTIONS) : EMPTY_OPTIONS;

  if (id) {
    const detail = await findDeviceById(id);
    if (!detail.success || !detail.data) return <StateMessage variant="error" message={detail.message} />;
    const device = detail.data;
    if (isForm) {
      if (!access.update) return <StateMessage variant="forbidden" message="No tienes permiso para editar dispositivos." />;
      return (
        <>
          <Breadcrumbs current="Editar" back={{ label: device.name, href: deviceHref(device.id) }} />
          <PageTitle title={`Editar ${device.name}`} />
          <DeviceForm key={device.updatedAt} device={device} />
        </>
      );
    }
    const timeZone = await companyTimeZone();
    return (
      <PendingNavigationRoot>
        <Breadcrumbs current={device.name} />
        <PageTitle title={device.name} />
        <PendingSwap skeleton={<FormSkeleton />}>
          <DeviceDetail
            // Se vuelve a montar con los datos nuevos después de asignar, recoger o editar
            key={device.updatedAt}
            device={device}
            options={options}
            withBranches={withBranches}
            today={todayIn(timeZone)}
            timeZone={timeZone}
            canUpdate={access.update}
            canSeeCredentials={moduleAccess(user, DEVICE_CREDENTIALS_PERMISSION).read}
          />
        </PendingSwap>
      </PendingNavigationRoot>
    );
  }

  if (isForm) {
    if (!access.create) return <StateMessage variant="forbidden" message="No tienes permiso para dar de alta dispositivos." />;
    return (
      <>
        <Breadcrumbs current="Nuevo" />
        <PageTitle title="Nuevo dispositivo" />
        <ResetOnLeave>
          <DeviceForm key="new" />
        </ResetOnLeave>
      </>
    );
  }

  const rawAssigned = first(params.assigned);
  const list = await fetchDevices({
    page,
    limit,
    search: search || undefined,
    type: oneOf<DeviceType>(DEVICE_TYPES, first(params.type)),
    status: oneOf<DeviceStatus>(DEVICE_STATUSES, first(params.status)),
    assigned: rawAssigned === "true" ? true : rawAssigned === "false" ? false : undefined,
    employeeId: objectId(first(params.employeeId)),
    departmentId: objectId(first(params.departmentId)),
    branchId: withBranches ? objectId(first(params.branchId)) : undefined,
  });

  return (
    <DevicesList
      devices={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      options={options}
      withBranches={withBranches}
      canCreate={access.create}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/admin-employees/devices por el rewrite de proxy.ts
export default function PageDevices({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando dispositivos..." />}>
      <DevicesView searchParams={searchParams} />
    </Suspense>
  );
}
