import { Suspense } from "react";
import { fetchSalePriceLists, fetchSaleSettings } from "@/app/actions/sales-actions";
import SaleSettingsForm from "@/components/sales/SaleSettingsForm";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { SALE_SETTINGS_PERMISSION, SALES_REQUIRED_MODULES } from "@/lib/sales/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function SaleSettingsView() {
  const { user, modules } = await getCurrentTenantUser();
  if (!SALES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Ventas." />;
  }
  const access = moduleAccess(user, SALE_SETTINGS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de Ventas." />;
  const [res, priceLists] = await Promise.all([fetchSaleSettings(), fetchSalePriceLists()]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <PageTitle title="Configuración de Ventas" />
      <SaleSettingsForm key={res.data.updatedAt} settings={res.data} priceLists={priceLists.data ?? []} canEdit={access.update} fieldAccess={access.fields} />
    </>
  );
}

export default function PageSaleSettings() {
  return (
    <Suspense fallback={<LoadingPage message="Cargando configuración..." />}>
      <SaleSettingsView />
    </Suspense>
  );
}
