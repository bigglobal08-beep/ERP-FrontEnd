import {
  fetchCompanyAssignedModules,
  fetchCompanyOwner,
  findCompanyById,
} from "@/app/actions/companies-actions";
import {
  cancelCompanyCfdi,
  fetchCompanyBilling,
  fetchCompanyCfdis,
  saveCompanyBilling,
  stampCompanyTestCfdi,
  testCompanyBilling,
  uploadCompanyCsd,
} from "@/app/actions/companyBilling-actions";
import { fetchCompanyModules } from "@/app/actions/companyModules-actions";
import CompanyInfoOne from "@/components/companies/CompanyInfoOne";
import StateMessage from "@/components/ui/StateMessage";
import { can, type IAdmin } from "@/lib/auth/interface";

export default async function CompanyInfoOneView({
  id,
  admin,
}: {
  id: string;
  admin: IAdmin;
}) {
  const canReadCatalog = can(admin, "company-modules.read");
  const canListBilling = can(admin, "list.companies.billing");
  const canManageOwner = can(admin, "update.companies.owner");
  const [company, assigned, catalog, billing, owner] = await Promise.all([
    findCompanyById(id),
    fetchCompanyAssignedModules(id),
    canReadCatalog ? fetchCompanyModules() : null,
    canListBilling ? fetchCompanyBilling(id) : null,
    canManageOwner ? fetchCompanyOwner(id) : null,
  ]);

  if (!company.success || !company.data) {
    return <StateMessage variant="error" message={company.message} />;
  }

  // Si falla el catálogo no se debe poder guardar: el PUT reemplaza toda la asignación
  const modulesError = !assigned.success
    ? assigned.message
    : catalog && !catalog.success
      ? catalog.message
      : undefined;

  return (
    <CompanyInfoOne
      company={company.data}
      baseDomain={process.env.BASE_DOMAIN ?? "localhost"}
      catalog={catalog?.data ?? []}
      assigned={assigned.data?.modules ?? []}
      modulesError={modulesError}
      canUpdate={can(admin, "companies-clients.update")}
      canDelete={can(admin, "companies-clients.delete")}
      canReadCatalog={canReadCatalog}
      owner={
        owner && {
          data: owner.success ? (owner.data ?? null) : null,
          error: owner.success ? undefined : owner.message,
        }
      }
      billing={
        billing && {
          settings: billing.success ? (billing.data ?? null) : null,
          error: billing.success ? undefined : billing.message,
          canCreate: can(admin, "create.companies.billing"),
          canUpdate: can(admin, "update.companies.billing"),
          // Ligadas a esta empresa: el formulario no sabe a qué empresa llama
          actions: {
            save: saveCompanyBilling.bind(null, id),
            test: testCompanyBilling.bind(null, id),
            uploadCsd: uploadCompanyCsd.bind(null, id),
            testStamp: stampCompanyTestCfdi.bind(null, id),
            listCfdis: fetchCompanyCfdis.bind(null, id),
            cancelCfdi: cancelCompanyCfdi.bind(null, id),
          },
        }
      }
    />
  );
}
