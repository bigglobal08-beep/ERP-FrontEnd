import { fetchWhatsappSettings } from "@/app/actions/whatsapp-actions";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import WhatsappAccountForm from "@/components/whatsapp/WhatsappAccountForm";
import { getCurrentTenantUser } from "@/lib/tenantSession";
import { WHATSAPP_MODULE_TABS } from "@/lib/whatsapp/routes";

export default async function TenantWhatsappSettingsPage() {
  const { user, modules } = await getCurrentTenantUser();
  if (user.role !== "owner") return <StateMessage variant="forbidden" message="Solo el dueño de la empresa puede administrar la cuenta de WhatsApp." />;
  const res = await fetchWhatsappSettings("tenant");
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <PageTitle title="Ajustes de WhatsApp" />
      <WhatsappAccountForm
        scope="tenant"
        settings={res.data ?? null}
        canSave
        canTest
        moduleLinks={WHATSAPP_MODULE_TABS.filter((tab) => modules.some((module) => module.key === tab.module))}
      />
    </>
  );
}
