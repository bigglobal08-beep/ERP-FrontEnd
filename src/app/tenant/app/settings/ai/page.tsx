import { fetchAiSettings, fetchAiUsage } from "@/app/actions/ai-actions";
import { fetchTenantUsers } from "@/app/actions/tenant-users-actions";
import AiSettingsScreen from "@/components/ai/AiSettingsScreen";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { AI_CHAT_MODULE } from "@/lib/ai/routes";
import { getCurrentTenantUser } from "@/lib/tenantSession";

export default async function TenantAiSettingsPage() {
  const { user, modules } = await getCurrentTenantUser();
  if (user.role !== "owner") return <StateMessage variant="forbidden" message="Solo el dueño de la empresa puede configurar la IA." />;
  if (!modules.some((module) => module.key === AI_CHAT_MODULE)) {
    return <StateMessage variant="forbidden" message="Tu empresa no tiene el módulo Chat IA." />;
  }
  const [settings, usage, users] = await Promise.all([fetchAiSettings(), fetchAiUsage(), fetchTenantUsers()]);
  if (!settings.success) return <StateMessage variant="error" message={settings.message} />;
  return (
    <>
      <PageTitle title="Inteligencia artificial" />
      <AiSettingsScreen
        settings={settings.data ?? null}
        // El dueño solo tiene el tope de la empresa
        users={(users.data ?? []).filter((item) => item.role !== "owner").map(({ id, name }) => ({ id, name }))}
        usersError={users.success ? null : users.message}
        usage={usage.data ?? null}
        usageError={usage.success ? null : usage.message}
      />
    </>
  );
}
