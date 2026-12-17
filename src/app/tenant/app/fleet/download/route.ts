import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";
import { FLEET_EXPORT_FILTERS } from "@/lib/fleet/routes";

// GET /app/fleet/download?entity=vehicles|trailers|drivers&kind=template|export&<filtros o ids>
// Reenvía el .xlsx del API con la sesión de la cookie (el token nunca llega al navegador).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const entity = params.get("entity");
  if (entity !== "vehicles" && entity !== "trailers" && entity !== "drivers") return new NextResponse("Colección no válida", { status: 400 });
  const kind = params.get("kind") === "template" ? "template" : "export";
  const query: Record<string, string[]> = {};
  if (kind === "export") {
    for (const key of [...FLEET_EXPORT_FILTERS, "ids"]) {
      const values = params.getAll(key).filter(Boolean);
      if (values.length) query[key] = values;
    }
  }
  try {
    const file = await apiDownload(`/tenant/fleet/${entity}/${kind === "template" ? "import-template" : "export"}`, query);
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="flota.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
