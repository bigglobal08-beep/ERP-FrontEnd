import { NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";

// GET /app/admin-employees/employees/download: plantilla de carga masiva de empleados.
// Reenvía el .xlsx del API al navegador con la sesión de la cookie (el token nunca llega al navegador).
export async function GET() {
  try {
    const file = await apiDownload("/tenant/admin-employees/employees/import-template");
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="plantilla-empleados.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
