import Link from "next/link";
import AppearanceSettings from "@/components/settings/AppearanceSettings";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Ajustes → Apariencia (prueba): plantillas de colores para el ERP.
export default async function AppearancePage() {
  const { user, company, branches, currentBranchId } = await getCurrentTenantUser();
  if (user.role !== "owner") return <StateMessage variant="forbidden" message="Solo el dueño de la empresa puede cambiar la apariencia." />;
  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li>
            <Link href="/app/settings">Ajustes</Link>
          </li>
          <li>Apariencia</li>
        </ul>
      </div>
      <PageTitle title="Apariencia" />
      {/* La vista previa lleva el nombre de la empresa y la sucursal actual de la sesión */}
      <AppearanceSettings companyName={company.nameCompany} branchName={branches.find((branch) => branch.id === currentBranchId)?.name ?? null} />
    </>
  );
}
