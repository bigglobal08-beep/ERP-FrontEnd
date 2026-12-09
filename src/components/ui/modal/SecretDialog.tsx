"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import FormDialog from "./FormDialog";

// Muestra un dato que solo se ve UNA vez (ej. una contraseña temporal) con botón para copiarlo. Al cerrar ya no
// se puede volver a consultar: el texto lo dice para que se copie antes de salir.
export default function SecretDialog({
  title,
  message,
  secret,
  onClose,
  large = false,
  copiedLabel = "Copiada",
}: {
  title: string;
  message: string;
  secret: string;
  onClose: () => void;
  // Texto grande y centrado (ej. el NIP de 6 dígitos de un empleado)
  large?: boolean;
  copiedLabel?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <FormDialog title={title} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm">{message}</p>
        <div className="bg-base-200 rounded-box flex items-center justify-between gap-2 p-3">
          <code className={`font-semibold select-all ${large ? "flex-1 text-center text-4xl tracking-[0.3em]" : "text-lg tracking-wider"}`}>{secret}</code>
          <button type="button" className="btn btn-sm" onClick={copy}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? copiedLabel : "Copiar"}
          </button>
        </div>
        <p className="text-warning text-xs">Al cerrar esta ventana ya no se podrá volver a ver.</p>
        <div className="flex justify-end">
          <button type="button" className="btn btn-neutral btn-sm" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </FormDialog>
  );
}
