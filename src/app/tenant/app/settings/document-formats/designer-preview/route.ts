import type { NextRequest } from "next/server";
import { forwardPdf } from "@/lib/documentDesigner/pdfResponse";

// POST /app/settings/document-formats/designer-preview { source, header, footer, blocks, fields }: PDF con datos de ejemplo
export const POST = (request: NextRequest) => forwardPdf(request, "/tenant/settings/document-templates/preview");
