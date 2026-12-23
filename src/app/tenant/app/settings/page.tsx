import { BookOpen, Mail, MessageCircle, Palette, Receipt } from "lucide-react";
import Link from "next/link";
import ConditionalRender from "@/components/ui/ConditionalRender";
import PageTitle from "@/components/ui/PageTitle";
import { getCurrentTenantUser } from "@/lib/tenantSession";

export default async function TenantSettingsPage() {
  const { user } = await getCurrentTenantUser();
  return (
    <>
      <PageTitle title="Ajustes" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {/* Para todos: el manual del ERP con buscador */}
        <Link href="/app/settings/help" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
          <div className="card-body flex-row items-center gap-3 p-4">
            <BookOpen className="size-6 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <span className="font-semibold">Documentación</span>
              <p className="text-sm text-base-content/70">Manual de los módulos: busca cómo hacer algo («facturar un pedido»).</p>
            </div>
          </div>
        </Link>
        <ConditionalRender cond={user.role === "owner"}>
          <Link href="/app/settings/email" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
            <div className="card-body flex-row items-center gap-3 p-4">
              <Mail className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="font-semibold">Correo</span>
                <p className="text-sm text-base-content/70">Servidor SMTP y envío de documentos.</p>
              </div>
            </div>
          </Link>
          <Link href="/app/settings/whatsapp" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
            <div className="card-body flex-row items-center gap-3 p-4">
              <MessageCircle className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="font-semibold">WhatsApp</span>
                <p className="text-sm text-base-content/70">Cuenta de Meta para mandar avisos y documentos.</p>
              </div>
            </div>
          </Link>
          <Link href="/app/settings/appearance" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
            <div className="card-body flex-row items-center gap-3 p-4">
              <Palette className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="font-semibold">Apariencia</span>
                <p className="text-sm text-base-content/70">Plantillas de colores del ERP (en prueba).</p>
              </div>
            </div>
          </Link>
          <Link href="/app/settings/billing" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
            <div className="card-body flex-row items-center gap-3 p-4">
              <Receipt className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="font-semibold">Timbrado fiscal</span>
                <p className="text-sm text-base-content/70">Proveedor de timbres, datos del emisor y certificado CSD.</p>
              </div>
            </div>
          </Link>
        </ConditionalRender>
      </div>
      <ConditionalRender cond={user.role !== "owner"}>
        <p className="mt-4 text-sm text-base-content/60">Correo, WhatsApp, timbrado fiscal y apariencia los administra el dueño de la empresa.</p>
      </ConditionalRender>
    </>
  );
}
