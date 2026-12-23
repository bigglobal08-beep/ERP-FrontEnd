// CONSTANCIAS OCULTAS: por ahora no se usan. Para regresarlas, borra este bloque y descomenta el código de abajo
export function GET() {
  return new Response(null, { status: 404 });
}

// import { forwardPdf } from "@/lib/pdfRoute";
//
// // GET /app/me/certificates/<id>/pdf: el firmante lee la constancia antes de firmar (404 si no está en ella)
// export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
//   const { id } = await params;
//   return forwardPdf(id, (certificateId) => `/tenant/me/certificates/${certificateId}/pdf`, "constancia.pdf");
// }
