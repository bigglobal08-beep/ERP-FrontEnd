import { Suspense } from "react";
import MyDeliveriesPage from "@/components/logistics/driver/MyDeliveriesPage";
import LoadingPage from "@/components/ui/LoadingPage";

// Mis entregas: la pantalla del chofer en su celular.
export default function PageMyDeliveries() {
  return (
    <Suspense fallback={<LoadingPage message="Cargando tus entregas..." />}>
      <MyDeliveriesPage />
    </Suspense>
  );
}
