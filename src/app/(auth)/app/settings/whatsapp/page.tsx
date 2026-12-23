import Link from "next/link";
import { Suspense } from "react";
import { fetchWhatsappSettings } from "@/app/actions/whatsapp-actions";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import AdminWhatsappSettings from "@/components/whatsapp/AdminWhatsappSettings";
import { can } from "@/lib/auth/interface";
import { getCurrentAdmin } from "@/lib/session";
import { GI_WHATSAPP_PERMISSIONS } from "@/lib/whatsapp/routes";

async function WhatsappSettingsView() {
  const admin = await getCurrentAdmin();
  if (!can(admin, GI_WHATSAPP_PERMISSIONS.list)) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de WhatsApp." />;
  }
  const res = await fetchWhatsappSettings("admin");
  if (!res.success) return <StateMessage variant="error" message={res.message} />;

  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li><Link href="/app/settings">Configuración</Link></li>
          <li>WhatsApp</li>
        </ul>
      </div>
      <PageTitle title="WhatsApp" />
      <AdminWhatsappSettings
        settings={res.data ?? null}
        canCreate={can(admin, GI_WHATSAPP_PERMISSIONS.create)}
        canUpdate={can(admin, GI_WHATSAPP_PERMISSIONS.update)}
      />
    </>
  );
}

export default function WhatsappSettingsPage() {
  return (
    <Suspense fallback={<LoadingPage />}>
      <WhatsappSettingsView />
    </Suspense>
  );
}
