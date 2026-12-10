"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

// Diálogo para formularios cortos. Sus forms usan errorMode="inline":
// los toasts quedarían detrás del top layer del <dialog>
export default function FormDialog({
  title,
  onClose,
  children,
  wide = false,
  persistent = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  // Más ancho, para tablas (ej. el resumen de una importación); "xl" para tablas con muchas columnas
  wide?: boolean | "xl";
  // Escape no lo cierra: solo sus botones (ej. un código que se muestra una sola vez)
  persistent?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    // Sin cleanup: en StrictMode un close() dispararía onClose y cerraría el diálogo al abrir
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onClose={onClose}
      onCancel={persistent ? (event) => event.preventDefault() : undefined}
    >
      <div className={`modal-box ${wide === "xl" ? "max-w-6xl" : wide ? "max-w-4xl" : "max-w-lg"}`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button
            type="button"
            aria-label="Cerrar"
            className="btn btn-ghost btn-sm btn-circle"
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
