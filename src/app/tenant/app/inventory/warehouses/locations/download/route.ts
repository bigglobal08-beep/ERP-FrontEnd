import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload, pathId } from "@/lib/api";

// GET /app/branches/warehouses/locations/download?kind=template|export&warehouseId=...
// Reenvía el .xlsx del API al navegador con la sesión de la cookie (el token nunca llega al navegador).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind") === "template" ? "template" : "export";
  const warehouseId = params.get("warehouseId") ?? "";
  if (!/^[a-f0-9]{24}$/i.test(warehouseId)) return new NextResponse("Almacén inválido", { status: 400 });

  try {
    const base = `/tenant/warehouses/${pathId(warehouseId)}/locations`;
    const file = await apiDownload(kind === "template" ? `${base}/import-template` : `${base}/export`);
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="ubicaciones.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
