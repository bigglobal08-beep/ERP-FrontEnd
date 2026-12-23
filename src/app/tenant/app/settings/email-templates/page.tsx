import Link from "next/link";
import { fetchEmailTemplates } from "@/app/actions/emailTemplates-actions";
import EmailTemplatesSettings from "@/components/settings/emailTemplates/EmailTemplatesSettings";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Ajustes → Plantillas de correo: asunto y mensaje de los documentos que se envían (solo el dueño).
export default async function EmailTemplatesPage() {
  const { user } = await getCurrentTenantUser();
  if (user.role !== "owner") return <StateMessage variant="forbidden" message="Solo el dueño de la empresa puede administrar las plantillas de correo." />;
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
