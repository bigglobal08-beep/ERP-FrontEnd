import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

// GET /app/sales/logistics/log?from=&to=&branchId= — la bitácora por chofer en Excel, con la sesión de la cookie
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const [dateFrom, dateTo] = [params.get("from") ?? "", params.get("to") ?? ""];
  if (!DAY.test(dateFrom) || !DAY.test(dateTo)) return new NextResponse("Elige el periodo", { status: 400 });
  try {
    const file = await apiDownload("/tenant/sales/logistics/driver-log/export", { dateFrom, dateTo, branchId: params.get("branchId") || undefined });
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? 'attachment; filename="bitacora-choferes.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
