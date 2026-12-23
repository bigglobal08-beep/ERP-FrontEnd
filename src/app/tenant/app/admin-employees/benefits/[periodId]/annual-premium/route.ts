import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/admin-employees/benefits/<periodId>/annual-premium: Excel de la prima anual (.xlsx). Reenvía el archivo del
// API con la sesión de la cookie; sin permiso de ver salarios, el back lo manda sin salario ni monto
export async function GET(_request: Request, { params }: { params: Promise<{ periodId: string }> }) {
  const { periodId } = await params;
  return forwardPdf(periodId, (id) => `/tenant/admin-employees/benefits/${id}/annual-premium/excel`, "prima-anual.xlsx");
}
