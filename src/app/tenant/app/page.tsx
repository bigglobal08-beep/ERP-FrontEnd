import { Suspense } from "react";
import { fetchMyStatistics } from "@/app/actions/portal-actions";
import MyStatistics, { MyStatisticsSkeleton } from "@/components/portal/MyStatistics";
import LoadingPage from "@/components/ui/LoadingPage";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import { EMPLOYEES_MODULE } from "@/lib/adminEmployees/routes";
import { getCurrentTenant } from "@/lib/tenantSession";

async function MyStatisticsView() {
  const res = await fetchMyStatistics();
  if (!res.success || !res.data) return <StateMessage variant="error" message={res.message} />;
  return <MyStatistics data={res.data} />;
}

/** Se pide aparte: el saludo no espera a los números. */
function MyStatisticsSection() {
  return (
    <section className="mt-4">
      <h2 className="mb-2 text-lg font-semibold">Mis estadísticas</h2>
      <Suspense fallback={<MyStatisticsSkeleton />}>
        <MyStatisticsView />
      </Suspense>
    </section>
  );
}

async function TenantHome() {
  // Misma llamada que el layout: cache de React la hace una sola vez por render
  const { user, employee, modules } = await getCurrentTenant();

  // Empleado sin usuario: su inicio son sus estadísticas
  if (!user) {
    return (
      <>
        <PageTitle title={`Hola, ${employee?.firstName ?? "bienvenido"}`} />
        <MyStatisticsSection />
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
      {/* Usuario ligado a un empleado: también tiene portal */}
      {employee && modules.some((module) => module.key === EMPLOYEES_MODULE) && <MyStatisticsSection />}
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
