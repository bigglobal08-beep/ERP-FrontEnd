import { Mail, Palette, Receipt } from "lucide-react";
import Link from "next/link";
import ConditionalRender from "@/components/ui/ConditionalRender";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { getCurrentTenantUser } from "@/lib/tenantSession";

export default async function TenantSettingsPage() {
  const { user } = await getCurrentTenantUser();
  return (
    <>
      <PageTitle title="Ajustes" />
      <ConditionalRender cond={user.role === "owner"}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Link href="/app/settings/email" className="card card-border bg-base-100 transition-colors hover:bg-base-200">
            <div className="card-body flex-row items-center gap-3 p-4">
              <Mail className="size-6 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="font-semibold">Correo</span>
                <p className="text-sm text-base-content/70">Servidor SMTP y envío de documentos.</p>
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
        </div>
      </ConditionalRender>
      <ConditionalRender cond={user.role !== "owner"}>
        <StateMessage variant="forbidden" message="Solo el dueño de la empresa puede administrar los ajustes de la empresa." />
      </ConditionalRender>
    </>
  );
}
