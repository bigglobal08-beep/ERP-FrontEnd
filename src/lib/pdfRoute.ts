import { NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";

const text = (message: string, status: number) =>
  new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

const OBJECT_ID = /^[a-f0-9]{24}$/i;

/**
 * Reenvía un PDF del API con la sesión de la cookie (el token nunca llega al navegador). Un error regresa su mensaje
 * en texto plano con su status, para mostrarlo en un modal. query: parámetros extra para el API (ej. blank).
 */
export async function forwardPdf(
  id: string,
  apiPath: (id: string) => string,
  fileName: string,
  query?: Parameters<typeof apiDownload>[1],
) {
  if (!OBJECT_ID.test(id)) return text("El enlace no es válido", 400);
  try {
    const file = await apiDownload(apiPath(id), query);
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `inline; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return text(error.message, error.status);
  }
}
