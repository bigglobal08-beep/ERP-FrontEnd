import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";
import { parseInvoiceFilters } from "@/lib/invoices/routes";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// GET /app/invoicing/download?doc=invoice|credit_note&kind=xml|pdf&id=... | kind=payment-xml&id=... | kind=export&doc=...&<filtros>
// Reenvía el archivo del API con la sesión de la cookie (el token nunca llega al navegador).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind");
  const id = params.get("id") ?? "";
  const api = params.get("doc") === "credit_note" ? "/tenant/invoicing/customer-credit-notes" : "/tenant/invoicing/customer-invoices";
  const validId = /^[a-f\d]{24}$/i.test(id);
  try {
    let file;
    if ((kind === "xml" || kind === "pdf") && validId) {
      file = await apiDownload(`${api}/${id}/${kind}`);
    } else if ((kind === "payment-xml" || kind === "payment-pdf") && validId) {
      file = await apiDownload(`/tenant/invoicing/customer-payments/${id}/${kind === "payment-pdf" ? "pdf" : "xml"}`);
    } else {
      const { currentBranchId } = await getCurrentTenantUser();
      file = await apiDownload(`${api}/export`, { ...parseInvoiceFilters(params, currentBranchId), kind: undefined });
    }
    return new NextResponse(file.data, {
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": file.disposition ?? `attachment; filename="facturas.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return new NextResponse(error.message, { status: error.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
