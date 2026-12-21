import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/admin-employees/benefits/<periodId>/attendance-bonus: Excel del bono de asistencia (.xlsx). Reenvía el
// archivo del API con la sesión de la cookie (forwardPdf pasa el tipo y el nombre que manda el back)
export async function GET(_request: Request, { params }: { params: Promise<{ periodId: string }> }) {
  const { periodId } = await params;
  return forwardPdf(periodId, (id) => `/tenant/admin-employees/benefits/${id}/attendance-bonus/excel`, "bono-asistencia.xlsx");
}
