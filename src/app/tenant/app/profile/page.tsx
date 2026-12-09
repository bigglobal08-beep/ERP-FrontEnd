import { Suspense, type ReactNode } from "react";
import { changeEmployeePassword, changeTenantPassword } from "@/app/actions/tenantAuth-actions";
import {
  cancelTenantCfdi,
  fetchTenantBilling,
  fetchTenantCfdis,
  saveTenantBilling,
  stampTenantTestCfdi,
  testTenantBilling,
  uploadTenantCsd,
} from "@/app/actions/tenantBilling-actions";
import EmployeePasswordForm from "@/components/employeeSelf/EmployeePasswordForm";
import SwSapienSettings from "@/components/settings/SwSapienSettings";
import ConditionalRender from "@/components/ui/ConditionalRender";
import StateMessage from "@/components/ui/StateMessage";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatBusinessDate } from "@/lib/adminEmployees/interface";
import type { IEmployeeSelf } from "@/lib/tenantAuth/interface";
import { getCurrentTenant } from "@/lib/tenantSession";

const roleLabels = { owner: "Propietario", user: "Usuario" } as const;

const Item = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-base-content/60 text-xs">{label}</dt>
    <dd className="font-medium break-words">{children}</dd>
  </div>
);

// Mi perfil del empleado sin usuario: sus datos y su contraseña (no llama rutas del ERP)
function EmployeeProfile({ employee }: { employee: IEmployeeSelf }) {
  return (
    <>
      <PageTitle title={employee.fullName} />
      <dl className="mb-8 grid gap-4 sm:grid-cols-4">
        <Item label="Número de empleado">#{employee.employeeNumber}</Item>
        <Item label="Departamento">{employee.department?.name ?? "-"}</Item>
        <Item label="Puesto">{employee.position?.name ?? "-"}</Item>
        <Item label="Fecha de ingreso">{formatBusinessDate(employee.hireDate)}</Item>
      </dl>
      <section>
        {employee.hasPassword ? (
          <ChangePasswordForm changeAction={changeEmployeePassword} />
        ) : (
          <>
            <h3 className="mb-1 font-semibold">Contraseña</h3>
            <p className="text-base-content/70 mb-3 text-sm">
              Hoy entras con tu NIP. Crea una contraseña para entrar con tu número de empleado y tu contraseña. Tu NIP
              seguirá sirviendo para checar.
            </p>
            <EmployeePasswordForm />
          </>
        )}
        <p className="text-base-content/60 mt-4 text-sm">
          Si olvidas tu contraseña, pide a Recursos Humanos que restablezca tu acceso: volverás a entrar con un NIP nuevo.
        </p>
      </section>
    </>
  );
}

async function TenantProfileView() {
  // Misma llamada que el layout: cache de React la hace una sola vez por render
  const { user, employee, company } = await getCurrentTenant();
  if (!user) return employee ? <EmployeeProfile employee={employee} /> : null;
  // Solo el dueño configura la facturación de la empresa (el back también lo valida)
  const isOwner = user.role === "owner";
  const billing = isOwner ? await fetchTenantBilling() : null;

  return (
    <>
      <PageTitle title={user.name} />
      <dl className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-base-content/60 text-xs">Correo</dt>
          <dd className="font-medium break-words">{user.email}</dd>
        </div>
        <div>
          <dt className="text-base-content/60 text-xs">Estatus</dt>
          <dd>
            <StatusBadge active={user.active} />
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60 text-xs">Rol</dt>
          <dd className="font-medium">{roleLabels[user.role] ?? user.role}</dd>
        </div>
        <ConditionalRender cond={!!employee}>
          <div className="min-w-0 sm:col-span-3">
            <dt className="text-base-content/60 text-xs">Empleado ligado</dt>
            <dd className="font-medium break-words">
              {employee && [`#${employee.employeeNumber} ${employee.fullName}`, employee.position?.name].filter(Boolean).join(" · ")}
            </dd>
          </div>
        </ConditionalRender>
      </dl>
      <ChangePasswordForm changeAction={changeTenantPassword} />

      <ConditionalRender cond={!!billing}>
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-semibold">Facturación</h2>
          {billing && !billing.success ? (
            <StateMessage variant="error" message={billing.message} />
          ) : (
            <SwSapienSettings
              key={billing?.data?.updatedAt ?? "nueva"}
              settings={billing?.data ?? null}
              canCreate
              canUpdate
              actions={{
                save: saveTenantBilling,
                test: testTenantBilling,
                uploadCsd: uploadTenantCsd,
                testStamp: stampTenantTestCfdi,
                listCfdis: fetchTenantCfdis,
                cancelCfdi: cancelTenantCfdi,
              }}
              description={`Cuenta con la que ${company.nameCompany} factura a su cartera de clientes.`}
            />
          )}
        </section>
      </ConditionalRender>
    </>
  );
}

// Se sirve en <slug>.<dominio>/app/profile por el rewrite de proxy.ts
export default function PageTenantProfile() {
  return (
    <Suspense fallback={<LoadingPage />}>
      <TenantProfileView />
    </Suspense>
  );
}
