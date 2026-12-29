import type { NextRequest } from "next/server";
import { forwardPdf } from "@/lib/documentDesigner/pdfResponse";

// POST /app/admin-employees/configSystem/canvas-preview { type, layout }: PDF de ejemplo del formato de RH que se diseña
export const POST = (request: NextRequest) => forwardPdf(request, "/tenant/admin-employees/document-canvases/preview");
