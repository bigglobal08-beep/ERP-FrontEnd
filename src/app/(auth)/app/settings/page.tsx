import { ListTree, MessageCircle, Receipt } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { can } from "@/lib/auth/interface";
import { getCurrentAdmin } from "@/lib/session";
import { GI_WHATSAPP_PERMISSIONS, WHATSAPP_SETTINGS_PATH } from "@/lib/whatsapp/routes";

// Ajustes del sistema. Empresas, Usuarios, Módulos y Permisos se abren desde el menú lateral.
// "Menú lateral" va fijo aquí: así se llega al editor aunque el menú de la base no exista o se borre.
// permissions vacío = lo ven todos los administradores
const shortcuts = [
  { href: "/app/menu", label: "Menú lateral", icon: ListTree, permissions: ["create.menu", "update.menu"] },
  { href: "/app/settings/billing", label: "Facturación (SW sapien)", icon: Receipt, permissions: ["view-card.settings.billing"] },
  { href: WHATSAPP_SETTINGS_PATH, label: "WhatsApp", icon: MessageCircle, permissions: [GI_WHATSAPP_PERMISSIONS.viewCard] },
];

async function Shortcuts() {
  const admin = await getCurrentAdmin();
  const visible = shortcuts.filter(
    ({ permissions }) => !permissions.length || permissions.some((permission) => can(admin, permission)),
  );

  if (!visible.length) {
    return <StateMessage variant="forbidden" message="Tu usuario no tiene pantallas asignadas." />;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {visible.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="card card-border bg-base-100 hover:bg-base-200 transition-colors"
        >
          <div className="card-body flex-row items-center gap-3 p-4">
            <Icon className="text-primary size-6 shrink-0" aria-hidden="true" />
            <span className="font-semibold">{label}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageTitle title="Configuración" />
      <Suspense fallback={<LoadingPage />}>
        <Shortcuts />
      </Suspense>
    </>
  );
}
