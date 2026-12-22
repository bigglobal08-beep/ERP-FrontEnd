import LoadingDots from "./LoadingDots";

// Misma tarjeta con tres puntos de la carga al cambiar de pantalla, para los fallback de <Suspense>
export default function LoadingPage({ message = "Cargando…" }: { message?: string }) {
  return (
    <div className="flex min-h-48 flex-1 items-center justify-center p-4" role="status">
      <div className="loading-card">
        <p className="text-center font-semibold">{message}</p>
        <LoadingDots />
      </div>
    </div>
  );
}
