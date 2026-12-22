import { forwardPdf } from "@/lib/pdfRoute";

// GET /app/me/device-waivers/<assignmentId>/pdf: quien está en la responsiva la lee antes de firmar (404 si no está en ella)
export async function GET(_request: Request, { params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = await params;
  return forwardPdf(assignmentId, (assignment) => `/tenant/me/device-waivers/${assignment}/pdf`, "responsiva.pdf");
}
