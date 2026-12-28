import { Suspense } from "react";
import { fetchSalePriceLists, fetchSaleSettings } from "@/app/actions/sales-actions";
import SaleSettingsForm from "@/components/sales/SaleSettingsForm";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import SettingsWithWhatsapp from "@/components/whatsapp/SettingsWithWhatsapp";
import type { RawSearchParams } from "@/lib/listParams";
import { SALE_SETTINGS_PERMISSION, SALES_MODULE, SALES_REQUIRED_MODULES } from "@/lib/sales/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function SaleSettingsView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [{ tab }, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  if (!SALES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Ventas. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, SALE_SETTINGS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de Ventas." />;
  const [res, priceLists] = await Promise.all([fetchSaleSettings(), fetchSalePriceLists()]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  const general = (
    <SaleSettingsForm key={res.data.updatedAt} settings={res.data} priceLists={priceLists.data ?? []} canEdit={access.update} fieldAccess={access.fields} />
  );
  return (
    <>
      <PageTitle title="Configuración de Ventas" />
      {/* WhatsApp lo configura solo el dueño: los demás ven la pantalla sin pestañas */}
      {user.role === "owner" ? (
        <SettingsWithWhatsapp module={SALES_MODULE} initialTab={Array.isArray(tab) ? tab[0] : tab}>
          {general}
        </SettingsWithWhatsapp>
      ) : (
        general
      )}
    </>
  );
}

export default function PageSaleSettings({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando configuración..." />}>
      <SaleSettingsView searchParams={searchParams} />
    </Suspense>
  );
}
