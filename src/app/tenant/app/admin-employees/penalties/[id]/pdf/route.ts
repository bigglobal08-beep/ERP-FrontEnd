import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/admin-employees/penalties/<id>/pdf: PDF de la penalización (borrador mientras faltan firmas). El back valida
// el permiso read de penalizaciones
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forwardPdf(id, (penaltyId) => `/tenant/admin-employees/penalties/${penaltyId}/pdf`, "penalizacion.pdf");
}
