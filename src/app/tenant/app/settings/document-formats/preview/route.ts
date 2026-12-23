import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";
import { isCommercialFormat } from "@/lib/documentFormats/interface";

const text = (message: string, status: number) => new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

// GET /app/settings/document-formats/preview?type=<documento>
// Reenvía el PDF de ejemplo del API con la sesión de la cookie (el token nunca llega al navegador).
export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("type") ?? "";
  if (!isCommercialFormat(type)) return text("Documento no válido", 400);
  try {
    const file = await apiDownload(`/tenant/settings/document-formats/${type}/preview`);
    return new NextResponse(file.data, {
      headers: { "Content-Type": file.contentType, "Content-Disposition": file.disposition ?? "inline", "Cache-Control": "no-store" },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return text(error.message, error.status);
  }
}
