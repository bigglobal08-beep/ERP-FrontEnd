import { Suspense } from "react";
import { fetchAiConversations, fetchAiStatus } from "@/app/actions/ai-actions";
import AiChatScreen from "@/components/ai/AiChatScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { AI_CHAT_MODULE } from "@/lib/ai/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

async function AiChatView() {
  const { user, modules } = await getCurrentTenantUser();
  if (!modules.some((module) => module.key === AI_CHAT_MODULE) || !moduleAccess(user, AI_CHAT_MODULE).read) {
    return <StateMessage variant="forbidden" message="No tienes acceso al Chat IA. Pídelo a quien administra los usuarios de tu empresa." />;
  }
  const [status, conversations] = await Promise.all([fetchAiStatus(), fetchAiConversations()]);
  if (!status.success || !status.data) return <StateMessage variant="error" message={status.message} />;
  if (!conversations.success) return <StateMessage variant="error" message={conversations.message} />;
  const items = conversations.data ?? [];
  return (
    // Ocupa justo la pantalla: solo los mensajes hacen scroll y el cuadro de texto siempre se ve
    <div className="flex h-full min-h-0 flex-col md:h-auto md:flex-1">
      <PageTitle title="Chat IA" />
      <AiChatScreen status={status.data} conversations={{ items, total: conversations.total ?? items.length }} owner={user.role === "owner"} />
    </div>
  );
}

export default function AiChatPage() {
  return (
    <Suspense fallback={<LoadingPage message="Cargando el chat..." />}>
      <AiChatView />
    </Suspense>
  );
}
