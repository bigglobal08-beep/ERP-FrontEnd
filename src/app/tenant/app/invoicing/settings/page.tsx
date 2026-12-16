import { fetchInvoicingSettings } from "@/app/actions/invoices-actions";
import InvoicingSettingsForm from "@/components/invoices/InvoicingSettingsForm";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { INVOICES_REQUIRED_MODULES, INVOICING_SETTINGS_PERMISSION } from "@/lib/invoices/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Configuración de Facturación: reglas de operación de la empresa (por ahora, series por sucursal).
export default async function PageInvoicingSettings() {
  const { user, modules } = await getCurrentTenantUser();
  if (!INVOICES_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene contratado el módulo de Facturación." />;
  }
  const access = moduleAccess(user, INVOICING_SETTINGS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de Facturación." />;
  const res = await fetchInvoicingSettings();
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <PageTitle title="Configuración de Facturación" />
      <InvoicingSettingsForm key={res.data.updatedAt ?? "new"} settings={res.data} canEdit={access.update} />
    </>
  );
}
