import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";
import { parsePurchaseFilters, purchaseFiltersQuery } from "@/lib/purchases/routes";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// GET /app/purchases/download?kind=pdf&id=<documento>&format=<otro formato>&download=1 (PDF; sin download se abre en la pestaña)
// GET /app/purchases/download?kind=template|export&view=quotations|orders&<filtros de la lista>
// Reenvía el .xlsx del API al navegador con la sesión de la cookie (el token nunca llega al navegador).
// La exportación interpreta los filtros igual que la lista (sucursal actual y "Mis compras" incluidos).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const pdfId = params.get("kind") === "pdf" ? (params.get("id") ?? "") : null;
  const kind = params.get("kind") === "template" ? "template" : "export";

  try {
    if (pdfId !== null) {
      const pdf = await apiDownload(`/tenant/purchases/orders/${encodeURIComponent(pdfId)}/pdf`, { format: params.get("format") || undefined });
      const disposition = pdf.disposition ?? 'inline; filename="documento.pdf"';
      return new NextResponse(pdf.data, {
        headers: {
          "Content-Type": pdf.contentType,
          "Content-Disposition": params.get("download") ? disposition.replace(/^inline/, "attachment") : disposition,
          "Cache-Control": "no-store",
        },
      });
    }
    let file;
    if (kind === "template") {
      file = await apiDownload("/tenant/purchases/import-template");
    } else {
      const view = params.get("view") === "orders" ? "orders" : "quotations";
      const { user, currentBranchId } = await getCurrentTenantUser();
      const order = params.get("order") || undefined;
      file = await apiDownload("/tenant/purchases/export", { ...purchaseFiltersQuery(parsePurchaseFilters(params, view, currentBranchId, user.id)), order });
    }
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="compras.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // redirect() (sesión vencida) se lanza como error especial: se deja pasar
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
