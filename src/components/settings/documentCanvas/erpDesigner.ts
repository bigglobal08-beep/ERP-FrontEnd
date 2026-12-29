import { createCanvasFormat, discardCanvasImage, setDefaultCanvasFormat, updateCanvasFormat, uploadCanvasImage } from "@/app/actions/documentCanvas-actions";
import type { CanvasDesigner } from "@/lib/documentCanvas/designer";
import { CANVAS_PREVIEW_PATH, ZONE_INFO } from "@/lib/documentCanvas/interface";

/** Diseñador de Ajustes › Formatos de documentos: comerciales, fiscales y etiquetas. */
export const ERP_DESIGNER: CanvasDesigner = {
  create: createCanvasFormat,
  update: updateCanvasFormat,
  setDefault: setDefaultCanvasFormat,
  uploadImage: uploadCanvasImage,
  discardImage: discardCanvasImage,
  previewPath: CANVAS_PREVIEW_PATH,
  palette: ["text", "logo", "line", "rect", "totals", "barcode", "qr", "places", "fiscal"],
  employee: false,
  zoneHints: { header: ZONE_INFO.header.hint, intro: ZONE_INFO.intro.hint, closing: ZONE_INFO.closing.hint, footer: ZONE_INFO.footer.hint },
  required: {
    missing: "Falta lo que pide el SAT",
    complete: "Lleva todo lo que pide el SAT",
    keep: "Lleva datos que pide el SAT: puedes moverlo o cambiar su diseño, pero no quitarlo.",
    tag: "SAT",
  },
};
