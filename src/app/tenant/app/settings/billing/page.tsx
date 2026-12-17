import {
  cancelTenantCfdi,
  fetchTenantBilling,
  fetchTenantCfdis,
  saveTenantBilling,
  stampTenantTestCfdi,
  testTenantBilling,
  uploadTenantCsd,
} from "@/app/actions/tenantBilling-actions";
import SwSapienSettings from "@/components/settings/SwSapienSettings";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { getCurrentTenantUser } from "@/lib/tenantSession";

export default async function TenantBillingSettingsPage() {
  const { user, company } = await getCurrentTenantUser();
  if (user.role !== "owner") {
    return <StateMessage variant="forbidden" message="Solo el dueño de la empresa puede administrar la configuración de timbrado fiscal." />;
  }
  const billing = await fetchTenantBilling();
  if (!billing.success) return <StateMessage variant="error" message={billing.message} />;
  return (
    <>
      <PageTitle title="Timbrado fiscal" />
      <SwSapienSettings
        key={billing.data?.updatedAt ?? "nueva"}
        settings={billing.data ?? null}
        canCreate
        canUpdate
        actions={{
          save: saveTenantBilling,
          test: testTenantBilling,
          uploadCsd: uploadTenantCsd,
          testStamp: stampTenantTestCfdi,
          listCfdis: fetchTenantCfdis,
          cancelCfdi: cancelTenantCfdi,
        }}
        description={`Cuenta con la que ${company.nameCompany} factura a su cartera de clientes.`}
      />
    </>
  );
}
