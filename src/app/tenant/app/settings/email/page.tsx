import { fetchTenantEmailSettings } from "@/app/actions/tenantSettings-actions";
import TenantEmailSettingsForm from "@/components/settings/TenantEmailSettingsForm";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { getCurrentTenantUser } from "@/lib/tenantSession";

export default async function TenantEmailSettingsPage() {
  const { user } = await getCurrentTenantUser();
  if (user.role !== "owner") return <StateMessage variant="forbidden" message="Solo el dueño de la empresa puede administrar la configuración de correo." />;
  const res = await fetchTenantEmailSettings();
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <PageTitle title="Ajustes de correo" />
      <TenantEmailSettingsForm key={JSON.stringify(res.data)} settings={res.data} />
    </>
  );
}
