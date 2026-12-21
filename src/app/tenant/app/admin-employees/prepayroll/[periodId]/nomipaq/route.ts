import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/admin-employees/prepayroll/<periodId>/nomipaq: plantilla de NOMIPAQ (.xlsx). Reenvía el archivo del API con
// la sesión de la cookie (forwardPdf pasa el tipo y el nombre que manda el back). El back valida el permiso read
export async function GET(_request: Request, { params }: { params: Promise<{ periodId: string }> }) {
  const { periodId } = await params;
  return forwardPdf(periodId, (id) => `/tenant/admin-employees/prepayroll/${id}/nomipaq`, "nomipaq.xlsx");
}
