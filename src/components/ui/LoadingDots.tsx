/**
 * Los tres puntos de carga del ERP (pantallas, cambio de pantalla y "Guardando…"). Toman el color principal de la
 * plantilla de Apariencia; cada plantilla puede darles su estilo con la clase `app-dots` (appearance.css). No usar
 * `loading-dots`: es de daisyUI y les pone una máscara que los corta.
 */
export default function LoadingDots() {
  return (
    <div className="app-dots flex gap-3" aria-hidden="true">
      <span className="animate-blink bg-primary size-3 rounded-full" />
      <span className="animate-blink bg-primary size-3 rounded-full [animation-delay:0.2s]" />
      <span className="animate-blink bg-primary size-3 rounded-full [animation-delay:0.4s]" />
    </div>
  );
}
