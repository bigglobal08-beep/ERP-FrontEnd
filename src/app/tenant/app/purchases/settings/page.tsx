import { Suspense } from "react";
import { fetchPurchaseSettings } from "@/app/actions/purchases-actions";
import PurchaseSettingsForm from "@/components/purchases/PurchaseSettingsForm";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { PURCHASE_SETTINGS_PERMISSION, PURCHASES_REQUIRED_MODULES } from "@/lib/purchases/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function PurchaseSettingsView() {
  const { user, modules } = await getCurrentTenantUser();
  if (!PURCHASES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Compras. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, PURCHASE_SETTINGS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de Compras." />;
  const res = await fetchPurchaseSettings();
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <PageTitle title="Configuración de Compras" />
      <PurchaseSettingsForm key={res.data.updatedAt} settings={res.data} canEdit={access.update} fieldAccess={access.fields} />
    </>
  );
}

export default function PagePurchaseSettings() {
  return (
    <Suspense fallback={<LoadingPage message="Cargando configuración..." />}>
      <PurchaseSettingsView />
    </Suspense>
  );
}
