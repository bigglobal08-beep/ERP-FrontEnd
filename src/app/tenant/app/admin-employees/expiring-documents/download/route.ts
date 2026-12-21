import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";
import { EXPIRING_DOCS_FILTERS } from "@/lib/adminEmployees/records";

// GET /app/admin-employees/expiring-documents/download?<filtros de la lista>: Excel de Documentos por vencer.
// Reenvía el .xlsx del API con la sesión de la cookie (el token nunca llega al navegador); sin page ni limit.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query: Record<string, string> = {};
  for (const key of EXPIRING_DOCS_FILTERS) {
    const value = params.get(key)?.trim();
    if (value) query[key] = value;
  }

  try {
    const file = await apiDownload("/tenant/admin-employees/expiring-documents/export", query);
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="documentos-por-vencer.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
