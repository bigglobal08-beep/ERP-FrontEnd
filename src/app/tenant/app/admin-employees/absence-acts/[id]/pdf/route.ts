import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/admin-employees/absence-acts/<id>/pdf: PDF del acta (borrador con marca de agua o el final). El back valida
// el permiso read de actas
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forwardPdf(id, (actId) => `/tenant/admin-employees/absence-acts/${actId}/pdf`, "acta-de-inasistencia.pdf");
}
