import { Suspense } from "react";
import { changeTenantPassword } from "@/app/actions/tenantAuth-actions";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StatusBadge from "@/components/ui/StatusBadge";
import { getCurrentTenant } from "@/lib/tenantSession";

const roleLabels = { owner: "Propietario", user: "Usuario" } as const;

async function TenantProfileView() {
  // Misma llamada que el layout: cache de React la hace una sola vez por render
  const { user } = await getCurrentTenant();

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
      </dl>
      <ChangePasswordForm changeAction={changeTenantPassword} />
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
