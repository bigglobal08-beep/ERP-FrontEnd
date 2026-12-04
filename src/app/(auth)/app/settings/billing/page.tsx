import Link from "next/link";
import { Suspense } from "react";
import {
  cancelBillingCfdi,
  fetchBillingCfdis,
  fetchBillingSettings,
  saveBillingSettings,
  stampTestCfdi,
  testBillingConnection,
  uploadBillingCsd,
} from "@/app/actions/settings-actions";
import SwSapienSettings from "@/components/settings/SwSapienSettings";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { can } from "@/lib/auth/interface";
import { getCurrentAdmin } from "@/lib/session";

async function BillingSettingsView() {
  const admin = await getCurrentAdmin();
  if (!can(admin, "list.settings.billing")) {
    return <StateMessage variant="forbidden" message="No tienes permiso para ver la configuración de facturación." />;
  }

  const res = await fetchBillingSettings();
  if (!res.success) return <StateMessage variant="error" message={res.message} />;
  const settings = res.data ?? null;

  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li><Link href="/app/settings">Configuración</Link></li>
          <li>Facturación</li>
        </ul>
      </div>
      <PageTitle title="Facturación" />
      {/* key: al guardar, el formulario se vuelve a montar con lo guardado */}
      <SwSapienSettings
        key={settings?.updatedAt ?? "nueva"}
        settings={settings}
        canCreate={can(admin, "create.settings.billing")}
        canUpdate={can(admin, "update.settings.billing")}
        actions={{
          save: saveBillingSettings,
          test: testBillingConnection,
          uploadCsd: uploadBillingCsd,
          testStamp: stampTestCfdi,
          listCfdis: fetchBillingCfdis,
          cancelCfdi: cancelBillingCfdi,
        }}
        description="Cuenta con la que GI Administración factura el ERP a las empresas."
      />
    </>
  );
}

export default function BillingSettingsPage() {
  return (
    <Suspense fallback={<LoadingPage />}>
      <BillingSettingsView />
    </Suspense>
  );
}
