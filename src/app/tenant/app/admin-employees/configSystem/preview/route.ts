import { type NextRequest, NextResponse } from "next/server";
import { isDocumentFormat } from "@/lib/adminEmployees/documentSettings";
import { ApiError, apiDownload } from "@/lib/api";

const text = (message: string, status: number) =>
  new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

// GET /app/admin-employees/configSystem/preview?format=<formato>
// Reenvía el PDF de vista previa del API con la sesión de la cookie (el token nunca llega al navegador).
export async function GET(request: NextRequest) {
  const format = request.nextUrl.searchParams.get("format") ?? "";
  if (!isDocumentFormat(format)) return text("Formato no válido", 400);

  try {
    const file = await apiDownload("/tenant/admin-employees/document-settings/preview", { format });
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `inline; filename="vista-previa-${format}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return text(error.message, error.status);
  }
}
