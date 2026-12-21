import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/admin-employees/roll-calls/<id>/pdf[?blank=true]: PDF del pase de lista (en blanco para palomear en papel,
// o con las marcas). El back valida el permiso read de pase de lista
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const blank = new URL(request.url).searchParams.get("blank") === "true";
  return forwardPdf(
    id,
    (rollCallId) => `/tenant/admin-employees/roll-calls/${rollCallId}/pdf`,
    blank ? "pase-de-lista-en-blanco.pdf" : "pase-de-lista.pdf",
    { blank },
  );
}
