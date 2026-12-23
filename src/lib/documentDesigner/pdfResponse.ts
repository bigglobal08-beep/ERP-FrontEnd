import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";

const text = (message: string, status: number) => new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

/** Reenvía al API el JSON del navegador y le regresa el PDF (el token nunca llega al navegador). */
export async function forwardPdf(request: NextRequest, path: string) {
  // Solo peticiones de la misma página: así otro sitio no puede usar la sesión
  if (!request.headers.get("content-type")?.includes("application/json")) return text("Petición no válida", 415);
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return text("Petición no válida", 400);
  try {
    const file = await apiDownload(path, undefined, body);
    return new NextResponse(file.data, {
      headers: { "Content-Type": file.contentType, "Content-Disposition": file.disposition ?? "inline", "Cache-Control": "no-store" },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return text(error.fieldErrors?.[0]?.message ?? error.message, error.status);
  }
}
