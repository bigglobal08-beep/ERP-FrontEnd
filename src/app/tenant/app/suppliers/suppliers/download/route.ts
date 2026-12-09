import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";
import { SUPPLIER_EXPORT_FILTERS } from "@/lib/suppliers/routes";

// GET /app/suppliers/suppliers/download?kind=template|export&<filtros de la lista>
// Reenvía el .xlsx del API al navegador con la sesión de la cookie (el token nunca llega al navegador).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind") === "template" ? "template" : "export";
  const query: Record<string, string[]> = {};
  if (kind === "export") {
    for (const key of SUPPLIER_EXPORT_FILTERS) {
      const values = params.getAll(key).filter(Boolean);
      if (values.length) query[key] = values;
    }
  }

  try {
    const file = await apiDownload(kind === "template" ? "/tenant/suppliers/import-template" : "/tenant/suppliers/export", query);
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="proveedores.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
