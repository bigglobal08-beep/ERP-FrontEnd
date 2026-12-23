"use client";

import { Download, FileText } from "lucide-react";
import type { MouseEvent } from "react";
import { modalError } from "@/components/ui/modal/modal";

/** «Ver PDF» (pestaña nueva) y «Descargar» de una cotización, pedido u orden de compra, con el formato de la empresa. */
export default function OrderPdfButtons({ kind, id, isDirty }: { kind: "purchase" | "sale"; id: string; isDirty: () => boolean }) {
  const href = `/app/${kind === "sale" ? "sales" : "purchases"}/download?kind=pdf&id=${encodeURIComponent(id)}`;
  // El PDF sale de lo guardado
  const guard = (event: MouseEvent) => {
    if (!isDirty()) return;
    event.preventDefault();
    void modalError("Guarda los cambios antes de generar el PDF.");
  };
  return (
    <div className="join">
      <a href={href} target="_blank" rel="noopener" className="btn btn-outline btn-sm join-item" onClick={guard}>
        <FileText className="size-4" aria-hidden="true" />
        Ver PDF
      </a>
      <a href={`${href}&download=1`} download className="btn btn-outline btn-sm join-item" onClick={guard} aria-label="Descargar PDF" title="Descargar PDF">
        <Download className="size-4" aria-hidden="true" />
      </a>
    </div>
  );
}
