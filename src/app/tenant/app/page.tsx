import { Suspense } from "react";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { getCurrentTenant } from "@/lib/tenantSession";

async function TenantHome() {
  // Misma llamada que el layout: cache de React la hace una sola vez por render
  const { user, employee, modules } = await getCurrentTenant();

  // Empleado sin usuario: todavía no tiene pantallas propias
  if (!user) {
    return (
      <>
        <PageTitle title={`Hola, ${employee?.firstName ?? "bienvenido"}`} />
        <StateMessage message="Pronto verás aquí tus vacaciones, permisos y checadas." />
      </>
    );
  }

  if (!modules.length) {
    return (
      <StateMessage message="Tu empresa todavía no tiene módulos asignados. Contacta a GI Administración." />
    );
  }

  return (
    <>
      <PageTitle title={`Hola, ${user.name}`} />
      <StateMessage message="Elige un módulo del menú para comenzar." />
    </>
  );
}

export default function PageTenantHome() {
  return (
    <Suspense fallback={<LoadingPage />}>
      <TenantHome />
    </Suspense>
  );
}
