import { fetchExchangeRates } from "@/app/actions/currency-actions";
import { fetchInvoicingSettings } from "@/app/actions/invoices-actions";
import CurrencySettings from "@/components/invoices/CurrencySettings";
import InvoicingSettingsForm from "@/components/invoices/InvoicingSettingsForm";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import SettingsWithWhatsapp from "@/components/whatsapp/SettingsWithWhatsapp";
import type { RawSearchParams } from "@/lib/listParams";
import { INVOICE_MODULE, INVOICING_SETTINGS_PERMISSION } from "@/lib/invoices/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Configuración de Facturación: reglas de operación de la empresa (por ahora, series por sucursal).
export default async function PageInvoicingSettings({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const [{ tab }, { user, modules }] = await Promise.all([searchParams, getCurrentTenantUser()]);
  // También para quien solo usa cuentas por pagar (sin Ventas)
  if (!["branches-tenants", INVOICE_MODULE].every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Facturación. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, INVOICING_SETTINGS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de Facturación." />;
  const [res, rates] = await Promise.all([fetchInvoicingSettings(), fetchExchangeRates()]);
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  const general = (
    <>
      <InvoicingSettingsForm key={res.data.updatedAt ?? "new"} settings={res.data} canEdit={access.update} />
      {/* Moneda y tipo de cambio: los usan ventas, compras, facturas, cobros y pagos a proveedores */}
      {rates.success && rates.data && (
        <div className="border-base-300 mt-6 border-t pt-6">
          <CurrencySettings key={rates.data.settings.updatedAt ?? "new"} data={rates.data} canEdit={access.update} />
        </div>
      )}
    </>
  );
  return (
    <>
      <PageTitle title="Configuración de Facturación" />
      {/* WhatsApp lo configura solo el dueño: los demás ven la pantalla sin pestañas */}
      {user.role === "owner" ? (
        <SettingsWithWhatsapp module={INVOICE_MODULE} initialTab={Array.isArray(tab) ? tab[0] : tab}>
          {general}
        </SettingsWithWhatsapp>
      ) : (
        general
      )}
    </>
  );
}
