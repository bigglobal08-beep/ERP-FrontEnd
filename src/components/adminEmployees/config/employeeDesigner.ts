import {
  createEmployeeCanvas,
  discardEmployeeCanvasImage,
  setDefaultEmployeeCanvas,
  updateEmployeeCanvas,
  uploadEmployeeCanvasImage,
} from "@/app/actions/employeeCanvas-actions";
import { EMPLOYEE_CANVAS_PREVIEW_PATH } from "@/lib/adminEmployees/documentCanvases";
import type { CanvasDesigner } from "@/lib/documentCanvas/designer";

/** Diseñador de RH: el mismo editor de Ajustes, con las rutas y los elementos de sus documentos. */
export const EMPLOYEE_DESIGNER: CanvasDesigner = {
  create: createEmployeeCanvas,
  update: updateEmployeeCanvas,
  setDefault: setDefaultEmployeeCanvas,
  uploadImage: uploadEmployeeCanvasImage,
  discardImage: discardEmployeeCanvasImage,
  previewPath: EMPLOYEE_CANVAS_PREVIEW_PATH,
  palette: ["text", "data", "signatures", "logo", "line", "rect", "barcode", "qr"],
  employee: true,
  zoneHints: {
    header: "En todas las páginas",
    intro: "Donde empieza el documento; si no cabe, sigue en otra página",
    closing: "Después del Inicio",
    footer: "En todas las páginas",
  },
  required: {
    missing: "Falta lo que este documento siempre lleva",
    complete: "Lleva todo lo obligatorio",
    keep: "Este documento siempre lo lleva: puedes moverlo o cambiar su diseño, pero no quitarlo.",
    tag: "Obligatorio",
  },
};
