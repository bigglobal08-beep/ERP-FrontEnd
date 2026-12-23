import Link from "next/link";
import { fetchEmailTemplates } from "@/app/actions/emailTemplates-actions";
import EmailTemplatesSettings from "@/components/settings/emailTemplates/EmailTemplatesSettings";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { managesEmailTemplates } from "@/lib/emailTemplates/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Ajustes → Plantillas de correo: asunto y mensaje de los documentos que se envían, según el permiso en cada módulo.
export default async function EmailTemplatesPage() {
  const { user } = await getCurrentTenantUser();
  if (!managesEmailTemplates(user)) return <StateMessage variant="forbidden" message="No tienes permiso para administrar las plantillas de correo." />;
  const res = await fetchEmailTemplates();
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li>
            <Link href="/app/settings">Ajustes</Link>
          </li>
          <li>Plantillas de correo</li>
        </ul>
      </div>
      <PageTitle title="Plantillas de correo" />
      <EmailTemplatesSettings groups={res.data} userEmail={user.email} />
    </>
  );
}
