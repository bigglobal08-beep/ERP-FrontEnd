"use client";

import { ChevronDown, Download, FileText } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { fetchPdfFormats } from "@/app/actions/documentCanvas-actions";
import { modalError } from "@/components/ui/modal/modal";
import type { IPdfFormat } from "@/lib/documentCanvas/interface";
import { PDF_SOURCES, type PdfKind } from "@/lib/documentCanvas/pdfSources";

/**
 * «Ver PDF» (pestaña nueva) y «Descargar» con el formato de la empresa. isDirty: la ficha tiene cambios sin guardar.
 * La flecha lo abre con otro formato sin cambiar el predeterminado.
 */
export default function PdfButtons({ kind, id, isDirty, small = false }: { kind: PdfKind; id: string; isDirty?: () => boolean; small?: boolean }) {
  const [formats, setFormats] = useState<IPdfFormat[] | null>(null);
  const [error, setError] = useState("");
  const href = `${PDF_SOURCES[kind].href}&id=${encodeURIComponent(id)}`;
  const button = `btn join-item ${small ? "btn-ghost btn-xs" : "btn-outline btn-sm"}`;
  const icon = small ? "size-3" : "size-4";
  // El PDF sale de lo guardado
  const guard = (event: MouseEvent) => {
    if (!isDirty?.()) return;
    event.preventDefault();
    void modalError("Guarda los cambios antes de generar el PDF.");
  };
  // Se piden al abrir el menú: la mayoría de las veces se usa el predeterminado
  const load = async () => {
    setError("");
    const res = await fetchPdfFormats(kind, id);
    if (res.success && res.data) setFormats(res.data);
    else setError(res.message);
  };
  return (
    <div className="join">
      <a href={href} target="_blank" rel="noopener" className={button} onClick={guard}>
        <FileText className={icon} aria-hidden="true" />
        Ver PDF
      </a>
      <div className="dropdown dropdown-end">
        <button type="button" tabIndex={0} className={`${button} px-2`} aria-label="Ver con otro formato" title="Ver con otro formato" onFocus={load}>
          <ChevronDown className={icon} aria-hidden="true" />
        </button>
        <ul tabIndex={0} className="dropdown-content menu menu-sm bg-base-100 rounded-box border-base-300 z-20 mt-1 w-64 border p-1 shadow">
          <li className="menu-title">Ver con el formato</li>
          {formats?.map((format) => (
            <li key={format.id}>
              <a href={`${href}&format=${encodeURIComponent(format.id)}`} target="_blank" rel="noopener" onClick={guard}>
                <span className="min-w-0 flex-1 break-words">{format.name}</span>
                {format.isDefault && <span className="badge badge-soft badge-success badge-xs">Predeterminado</span>}
              </a>
            </li>
          ))}
          {!formats && <li className={`px-3 py-2 ${error ? "text-error" : "text-base-content/60"}`}>{error || "Cargando..."}</li>}
        </ul>
      </div>
      <a href={`${href}&download=1`} download className={button} onClick={guard} aria-label="Descargar PDF" title="Descargar PDF">
        <Download className={icon} aria-hidden="true" />
      </a>
    </div>
  );
}
