"use client";

import { useRouter } from "next/navigation";
import { startTransition, useSyncExternalStore } from "react";
import StateMessage from "@/components/ui/StateMessage";

const subscribe = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

// En producción Next oculta el mensaje de los errores del servidor: se explica lo probable y se ofrece reintentar
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  // reset solo vuelve a dibujar en el cliente: refresh pide de nuevo los datos al servidor
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const message = online
    ? "No se pudo cargar esta pantalla. Puede que el servidor no esté respondiendo; espera un momento y reintenta."
    : "Sin conexión a internet. Revisa tu red y reintenta.";
  return (
    <StateMessage variant="error" message={message}>
      <button type="button" className="btn btn-neutral btn-sm" onClick={retry}>
        Reintentar
      </button>
    </StateMessage>
  );
}
