// CONSTANCIAS OCULTAS: por ahora no se usan. Para regresarlas, borra este bloque y descomenta el código de abajo
export function GET() {
  return new Response(null, { status: 404 });
}

// import { forwardPdf } from "@/lib/pdfRoute";
//
// // GET /app/admin-employees/certificates/<id>/pdf: PDF de la constancia (borrador mientras faltan firmas). El back valida
// // el permiso read de constancias
// export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
//   const { id } = await params;
//   return forwardPdf(id, (certificateId) => `/tenant/admin-employees/certificates/${certificateId}/pdf`, "constancia.pdf");
// }
