"use client";

import { modalError, withLoading } from "@/components/ui/modal/modal";

/** Nombre del archivo que manda el back en Content-Disposition (ej. prenomina-2026-25.xlsx). */
function fileNameOf(disposition: string | null, fallback: string) {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition ?? "");
  return match ? decodeURIComponent(match[1]) : fallback;
}

/**
 * Baja un archivo de un route handler propio como blob (Prenómina, Bonos y vales). Un error del back (404, 409...)
 * se muestra en un modal con su mensaje.
 */
export async function downloadXlsx(href: string, fallback: string) {
  const response = await withLoading(
    fetch(href, { cache: "no-store" }).catch(() => null),
    "Generando archivo...",
  );
  if (!response?.ok) {
    const message = response ? await response.text().catch(() => "") : "";
    await modalError(message || "No se pudo descargar el archivo.");
    return;
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileNameOf(response.headers.get("content-disposition"), fallback);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
