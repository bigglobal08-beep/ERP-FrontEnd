import { type NextRequest, NextResponse } from "next/server";
import { ApiError, apiDownload } from "@/lib/api";
import { parseInvoiceFilters } from "@/lib/invoices/routes";
import { getCurrentTenantUser } from "@/lib/tenantSession";

// GET /app/invoicing/download?doc=invoice|credit_note&kind=xml|pdf&id=...&format=<otro formato>&download=1 | kind=payment-xml&id=... | kind=export&doc=...&<filtros>
// Reenvía el archivo del API con la sesión de la cookie (el token nunca llega al navegador).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const kind = params.get("kind");
  const id = params.get("id") ?? "";
  const doc = params.get("doc");
  const api =
    doc === "credit_note"
      ? "/tenant/invoicing/customer-credit-notes"
      : doc === "advance"
        ? "/tenant/invoicing/customer-advances"
        : "/tenant/invoicing/customer-invoices";
  const validId = /^[a-f\d]{24}$/i.test(id);
  try {
    let file;
    if ((kind === "xml" || kind === "pdf") && validId) {
      file = await apiDownload(`${api}/${id}/${kind}`, { format: (kind === "pdf" && params.get("format")) || undefined });
      if (params.get("download")) file.disposition = file.disposition?.replace(/^inline/, "attachment") ?? null;
    } else if (kind === "statement" && validId) {
      // Estado de cuenta del cliente (id = cliente) en PDF
      const period = Object.fromEntries(
        ["from", "to"].map((key) => [key, params.get(key) ?? undefined]).filter(([, value]) => value && /^\d{4}-\d{2}-\d{2}$/.test(value)),
      );
      file = await apiDownload(`/tenant/invoicing/statements/${id}/pdf`, period);
    } else if (kind === "supplier-xml" && validId) {
      // XML del proveedor (factura o nota de crédito)
      file = await apiDownload(`/tenant/invoicing/${doc === "credit_note" ? "supplier-credit-notes" : "supplier-invoices"}/${id}/xml`);
    } else if (kind === "supplier-rep" && validId) {
      // Complemento de pago que mandó el proveedor
      file = await apiDownload(`/tenant/invoicing/supplier-payments/${id}/rep`);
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
