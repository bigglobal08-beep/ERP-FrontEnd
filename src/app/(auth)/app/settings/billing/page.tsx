import Link from "next/link";
import { Suspense } from "react";
import SwSapienSettings from "@/components/settings/SwSapienSettings";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";

async function BillingSettingsView() {
  // Pendiente: pedir la configuración guardada al back y revisar el permiso del admin
  return (
    <>
      <div className="breadcrumbs mb-2 text-sm">
        <ul>
          <li><Link href="/app/settings">Configuración</Link></li>
          <li>Facturación</li>
        </ul>
      </div>
      <PageTitle title="Facturación" />
      <SwSapienSettings settings={null} />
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
