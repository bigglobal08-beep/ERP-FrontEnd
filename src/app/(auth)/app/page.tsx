import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";

// Inicio del panel. Los accesos a las pantallas del sistema están en /app/settings (Configuración)
export default function AppPage() {
  return (
    <>
      <PageTitle title="Dashboard" />
      <StateMessage message="Aquí irá el resumen del panel." />
    </>
  );
}
