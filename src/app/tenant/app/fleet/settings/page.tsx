import { fetchFleetSettings } from "@/app/actions/fleet-actions";
import FleetSettingsForm from "@/components/fleet/FleetSettingsForm";
import WaybillSettingsForm from "@/components/fleet/trips/WaybillSettingsForm";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { FLEET_REQUIRED_MODULES, FLEET_SETTINGS_PERMISSION } from "@/lib/fleet/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Configuración de Flota: vencimientos, bloqueo con documentos vencidos, códigos automáticos y, si está contratada, la Carta Porte.
export default async function PageFleetSettings() {
  const { user, modules } = await getCurrentTenantUser();
  if (!FLEET_REQUIRED_MODULES.every((key) => modules.some((module) => module.key === key))) {
    return <StateMessage variant="forbidden" message="No tienes acceso al módulo de Flota. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const access = moduleAccess(user, FLEET_SETTINGS_PERMISSION);
  if (!access.read) return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de Flota." />;
  const res = await fetchFleetSettings();
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <PageTitle title="Configuración de Flota" />
      <FleetSettingsForm key={res.data.updatedAt ?? "new"} settings={res.data} canEdit={!!access.update} />
      {/* Solo si la empresa contrató Viajes o Cartas Porte (submódulo premium) */}
      {res.data.waybillContracted && <WaybillSettingsForm key={`cp-${res.data.updatedAt ?? "new"}`} settings={res.data.waybill} canEdit={!!access.update} />}
    </>
  );
}
