import { NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";

// GET /app/branches/inventory/initial-load/template: reenvía la plantilla de carga inicial con la sesión de la cookie
export async function GET() {
  try {
    const file = await apiDownload("/tenant/inventory/initial-load/template");
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="plantilla-carga-inicial.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
