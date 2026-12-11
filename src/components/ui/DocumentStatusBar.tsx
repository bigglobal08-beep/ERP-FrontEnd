import { Ban } from "lucide-react";

export type StatusStep = { value: string; label: string };

/**
 * Barra de estados de un documento (Inventario, Compras, Ventas…): los pasos de su flujo con el actual resaltado y
 * los anteriores marcados. Un estado fuera de los pasos (ej. cancelado) se muestra aparte, con los pasos apagados.
 */
export default function DocumentStatusBar({
  steps,
  current,
  offLabel,
}: {
  steps: StatusStep[];
  current: string;
  // Texto del estado cuando no es un paso del flujo (ej. "Cancelado")
  offLabel?: string;
}) {
  const index = steps.findIndex((step) => step.value === current);
  return (
    <div className="flex items-center gap-2">
      {index < 0 && (
        <span className="badge badge-soft badge-neutral badge-sm gap-1">
          <Ban className="size-3" aria-hidden="true" />
          {offLabel ?? current}
        </span>
      )}
      <ul className={`steps steps-horizontal text-xs ${index < 0 ? "opacity-40" : ""}`} aria-label="Estado del documento">
        {steps.map((step, i) => (
          <li
            key={step.value}
            className={`step min-w-20 ${i <= index ? "step-primary" : ""} ${i === index ? "font-semibold" : "text-base-content/60"}`}
            aria-current={i === index ? "step" : undefined}
          >
            {step.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
