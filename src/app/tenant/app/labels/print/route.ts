import type { NextRequest } from "next/server";
import { forwardPdf } from "@/lib/documentDesigner/pdfResponse";

// POST /app/labels/print { type, format, items }: PDF con una hoja por etiqueta
export const POST = (request: NextRequest) => forwardPdf(request, "/tenant/labels/print");
