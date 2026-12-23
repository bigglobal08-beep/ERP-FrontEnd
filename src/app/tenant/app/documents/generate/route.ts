import type { NextRequest } from "next/server";
import { forwardPdf } from "@/lib/documentDesigner/pdfResponse";

// POST /app/documents/generate { source, id, templateId, values }: PDF del documento con los datos de la ficha
export const POST = (request: NextRequest) => forwardPdf(request, "/tenant/documents/generate");
