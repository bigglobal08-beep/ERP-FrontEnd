import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/me/penalties/<id>/pdf: el firmante lee la penalización antes de firmar (404 si no está en ella)
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return forwardPdf(id, (penaltyId) => `/tenant/me/penalties/${penaltyId}/pdf`, "penalizacion.pdf");
}
