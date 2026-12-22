import { NextResponse } from "next/server";
import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/admin-employees/devices/<id>/assignments/<assignmentId>/waiver/pdf: PDF de la responsiva (BORRADOR hasta que
// se firma la entrega). El back valida el permiso read de Dispositivos
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; assignmentId: string }> }) {
  const { id, assignmentId } = await params;
  // forwardPdf revisa el id de la asignación; el del dispositivo se revisa aquí
  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return new NextResponse("El enlace no es válido", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  return forwardPdf(
    assignmentId,
    (assignment) => `/tenant/admin-employees/devices/${id}/assignments/${assignment}/waiver/pdf`,
    "responsiva.pdf",
  );
}
