import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";

// GET /app/fleet/waybills/pdf?id=<Carta Porte>&format=<otro formato>&download=1: reenvía el PDF de la Carta Porte con la sesión de la cookie.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const id = params.get("id") ?? "";
  if (!/^[a-f\d]{24}$/i.test(id)) return new NextResponse("Carta Porte no válida", { status: 400 });
  try {
    const file = await apiDownload(`/tenant/fleet/waybills/${id}/pdf`, { format: params.get("format") || undefined });
    const disposition = file.disposition ?? `inline; filename="carta-porte.pdf"`;
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": params.get("download") ? disposition.replace(/^inline/, "attachment") : disposition,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
