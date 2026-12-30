import { BookOpen, Bot, FileText, Mail, MailOpen, MessageCircle, Receipt } from "lucide-react";
import Link from "next/link";
import ConditionalRender from "@/components/ui/ConditionalRender";
import PageTitle from "@/components/ui/PageTitle";
import { AI_CHAT_MODULE, AI_SETTINGS_PATH } from "@/lib/ai/routes";
import { managesDocumentFormats } from "@/lib/documentFormats/access";
import { managesEmailTemplates } from "@/lib/emailTemplates/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

export default async function TenantSettingsPage() {
  const { user, modules } = await getCurrentTenantUser();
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
        <ConditionalRender cond={managesDocumentFormats(user)}>
          <Link href="/app/settings/document-formats" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
            <div className="card-body flex-row items-center gap-3 p-4">
              <FileText className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="font-semibold">Formatos de documentos</span>
                <p className="text-sm text-base-content/70">Logo, columnas y condiciones de los PDF, y tus documentos: garantías, pagarés, contratos.</p>
              </div>
            </div>
          </Link>
        </ConditionalRender>
        <ConditionalRender cond={managesEmailTemplates(user)}>
          <Link href="/app/settings/email-templates" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
            <div className="card-body flex-row items-center gap-3 p-4">
              <MailOpen className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="font-semibold">Plantillas de correo</span>
                <p className="text-sm text-base-content/70">Asunto y mensaje de cotizaciones, órdenes, facturas y demás documentos.</p>
              </div>
            </div>
          </Link>
        </ConditionalRender>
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
          <ConditionalRender cond={modules.some((module) => module.key === AI_CHAT_MODULE)}>
            <Link href={AI_SETTINGS_PATH} className="card card-border bg-base-100 transition-colors hover:bg-base-200">
              <div className="card-body flex-row items-center gap-3 p-4">
                <Bot className="size-6 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <span className="font-semibold">Inteligencia artificial</span>
                  <p className="text-sm text-base-content/70">Conecta la IA de tu empresa, pon topes y ve el consumo.</p>
                </div>
              </div>
            </Link>
          </ConditionalRender>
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
        <p className="mt-4 text-sm text-base-content/60">El servidor de correo, WhatsApp, la inteligencia artificial y el timbrado fiscal los administra el dueño de la empresa.</p>
      </ConditionalRender>
    </>
  );
}
