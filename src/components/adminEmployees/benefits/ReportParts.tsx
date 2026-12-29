"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { downloadXlsx } from "@/components/ui/downloadXlsx";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { employeeConfigTabHref } from "@/lib/adminEmployees/routes";

// Partes comunes de los reportes por periodo: Bonos y Vales de despensa

export function DownloadButton({ href, fallback }: { href: string; fallback: string }) {
  return (
    <button type="button" className="btn btn-sm" onClick={() => void downloadXlsx(href, fallback)}>
      <Download className="size-4" aria-hidden="true" />
      Descargar Excel
    </button>
  );
}

/** Estado vacío con enlace a la pestaña de Configuración (solo con permiso de verla). */
export function EmptyWithLink({
  message,
  tab,
  linkText,
  canSeeConfig,
}: {
  message: string;
  tab: string;
  linkText: string;
  canSeeConfig: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <StateMessage message={message} />
      {canSeeConfig && (
        <Link href={employeeConfigTabHref(tab)} className="link link-primary text-sm">
          {linkText}
        </Link>
      )}
    </div>
  );
}

/** "Congelado" con su fecha, o "Vista previa" mientras la prenómina está abierta. */
export function FrozenBadge({ frozen, frozenAt, timeZone }: { frozen: boolean; frozenAt: string | null; timeZone: string }) {
  if (!frozen) {
    return (
      <>
        <span className="badge badge-sm badge-warning">Vista previa</span>
        <span className="text-base-content/60 text-xs">Cambia con las incidencias hasta cerrar la prenómina</span>
      </>
    );
  }
  return (
    <>
      <span className="badge badge-sm badge-ghost">Congelado</span>
      {frozenAt && <span className="text-base-content/60 text-xs">el {formatDateTimeIn(frozenAt, timeZone)}</span>}
    </>
  );
}
