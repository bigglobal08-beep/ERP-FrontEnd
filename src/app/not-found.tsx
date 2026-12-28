import StateMessage from "@/components/ui/StateMessage";

/** Dirección que no existe (404): en español y con salida al inicio de la app. */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <StateMessage message="Esta página no existe. Puede que la dirección esté mal escrita o que la pantalla haya cambiado de lugar.">
        {/* Recarga completa: la raíz decide a dónde ir según la sesión y la empresa */}
        <a className="btn btn-neutral btn-sm" href="/app">
          Ir al inicio
        </a>
      </StateMessage>
    </main>
  );
}
