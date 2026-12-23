import ProfileTabs from "@/components/profile/ProfileTabs";
import AppearanceSettings from "@/components/settings/AppearanceSettings";
import PageTitle from "@/components/ui/PageTitle";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// Mi perfil → Apariencia: plantillas de colores del ERP; cada usuario elige la suya.
export default async function ProfileAppearancePage() {
  const { company, user, branches, currentBranchId } = await getCurrentTenantUser();
  return (
    <>
      <PageTitle title={user.name} />
      <ProfileTabs current="appearance" />
      {/* La vista previa lleva el nombre de la empresa y la sucursal actual de la sesión */}
      <AppearanceSettings companyName={company.nameCompany} branchName={branches.find((branch) => branch.id === currentBranchId)?.name ?? null} />
    </>
  );
}
