import type { NextRequest } from "next/server";
import { forwardPdf } from "@/lib/documentDesigner/pdfResponse";

// POST /app/settings/document-formats/canvas-preview { type, layout, lines }: PDF de ejemplo de lo que se diseña
export const POST = (request: NextRequest) => forwardPdf(request, "/tenant/settings/document-canvases/preview");
