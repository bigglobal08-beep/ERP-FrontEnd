import type { CanvasBand, CanvasElement, EmployeeSamples } from "./interface";
import { fillText, LINE_HEIGHT, round } from "./layout";

// Los formatos de RH llevan textos y datos de largo variable: el lienzo los hace crecer y recorre lo que tengan abajo,
// con las mismas reglas que el PDF (measureData, measureSignatures y flow en canvas-pdf del back).

let context: CanvasRenderingContext2D | null = null;
/** Ancho del texto en puntos. Arial mide lo mismo que la Helvetica del PDF. */
function widthOf(text: string, size: number, bold: boolean): number {
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return text.length * size * 0.5;
  // A 100 px y a escala: los tamaños chicos se redondean
  context.font = `${bold ? 700 : 400} 100px Helvetica, Arial, sans-serif`;
  return (context.measureText(text).width * size) / 100;
}

/** Parte el texto en líneas que caben en el ancho, igual que wrapText en el back. */
export function wrapLines(value: string, size: number, maxWidth: number, bold: boolean): string[] {
  const lines: string[] = [];
  const fits = (text: string) => widthOf(text, size, bold) <= maxWidth;
  for (const paragraph of value.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (fits(test)) {
        line = test;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      // Palabra más larga que la línea: se corta
      for (const char of word) {
        if (line && !fits(line + char)) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

export const DATA_PAD = 4;
export type DataRow = { label: string[]; value: string[]; height: number };
/** Tabla de datos: la etiqueta ocupa el 29 % del ancho. */
export function dataRows(element: Extract<CanvasElement, { type: "data" }>, rows: [string, string][]): { labelWidth: number; rows: DataRow[] } {
  const { width, size } = element;
  const labelWidth = width * 0.29;
  return {
    labelWidth,
    rows: rows.map(([name, text]) => {
      const label = wrapLines(name, size, labelWidth - DATA_PAD * 3, true);
      const value = wrapLines(text, size, width - labelWidth - DATA_PAD * 2, false);
      return { label, value, height: Math.max(label.length, value.length) * size * LINE_HEIGHT + DATA_PAD * 2 };
    }),
  };
}

export type SignatureRow = { boxes: { caption: string[]; name: string }[]; height: number };
/** Nombre de muestra: en el documento sale el de quien firma. */
const SAMPLE_NAME = "Nombre";
export function signatureRows(element: Extract<CanvasElement, { type: "signatures" }>, captions: string[]) {
  const { width, size, perRow } = element;
  const scale = size / 9;
  const count = Math.max(1, Math.min(perRow, captions.length));
  const gap = Math.min(24, width / (count * 5));
  const boxWidth = (width - gap * (count - 1)) / count;
  const rows: SignatureRow[] = [];
  for (let from = 0; from < captions.length; from += count) {
    const boxes = captions.slice(from, from + count).map((caption) => ({ caption: wrapLines(caption, size, boxWidth, false), name: SAMPLE_NAME }));
    const under = Math.max(2, ...boxes.map((box) => box.caption.length + 1));
    rows.push({ boxes, height: (63 + under * 11) * scale });
  }
  return { scale, gap, boxWidth, rows };
}

/** Texto con el tamaño que sale: "achicar si no cabe" lo baja de medio en medio punto. */
export function fitText(element: Extract<CanvasElement, { type: "text" }>, text: string): { size: number; height: number } {
  // Los asteriscos de las negritas no se dibujan
  const plain = text.replaceAll("**", "");
  const tall = (size: number) => (plain.trim() ? wrapLines(plain, size, element.width, element.bold).length * size * LINE_HEIGHT : 0);
  const overflows = (size: number) => tall(size) > element.height + 0.5 || plain.split(/\s+/).some((word) => widthOf(word, size, element.bold) > element.width);
  let { size } = element;
  while (element.shrink && size > 4 && overflows(size)) size -= 0.5;
  return { size, height: tall(size) };
}

/** Lo que mide ya lleno un elemento, cuánto se recorre y, en los textos, su letra. */
export type FlowItem = { height: number; shift: number; size?: number };
export type BandFlow = { height: number; items: FlowItem[] };

/** Zona tal como está diseñada: Ajustes, y el Encabezado y el Pie de RH (ahí lo que no cabe se corta). */
export const fixedBand = (band: CanvasBand): BandFlow => ({ height: band.height, items: band.elements.map(({ height }) => ({ height, shift: 0 })) });

/** Zona que crece: lo que un elemento crezca recorre a los que están abajo de él. values null = se ven las variables. */
export function flowBand(band: CanvasBand, values: Record<string, string> | null, samples: EmployeeSamples): BandFlow {
  const items = band.elements.map((element) => {
    const item: FlowItem & { element: CanvasElement } = { element, height: element.height, shift: 0 };
    if (element.type === "text") {
      const { size, height } = fitText(element, values ? fillText(element.text, values) : element.text);
      return { ...item, size, height: Math.max(element.height, height) };
    }
    const rows = element.type === "data" ? dataRows(element, samples.data).rows : element.type === "signatures" ? signatureRows(element, samples.signatures).rows : [];
    return { ...item, height: Math.max(element.height, rows.reduce((sum, row) => sum + row.height, 0)) };
  });
  for (const item of [...items].sort((a, b) => a.element.y - b.element.y)) {
    for (const above of items) {
      const extra = above.height - above.element.height;
      if (above !== item && (extra > 0 || above.shift > 0) && above.element.y + above.element.height <= item.element.y + 0.01) {
        item.shift = Math.max(item.shift, above.shift + extra);
      }
    }
  }
  // Un recuadro o una línea vertical que rodea a algo que creció, crece con él
  for (const item of items) {
    const { element } = item;
    if (element.type !== "rect" && !(element.type === "line" && element.height > element.width)) continue;
    const bottom = element.y + element.height;
    const inside = items.filter(
      (other) =>
        other !== item &&
        ["text", "data", "signatures"].includes(other.element.type) &&
        other.element.x + 0.01 >= element.x - 20 &&
        other.element.y >= element.y &&
        other.element.y < bottom &&
        other.element.x < element.x + Math.max(element.width, 40),
    );
    const reach = Math.max(0, ...inside.map((other) => other.shift + other.height - other.element.height - item.shift));
    if (reach <= 0) continue;
    item.height = element.height + reach;
    for (const below of items) if (below.element.y >= bottom - 0.01) below.shift = Math.max(below.shift, item.shift + reach);
  }
  // El espacio libre del final de la zona se conserva
  const designed = Math.max(0, ...items.map(({ element }) => element.y + element.height));
  const bottom = Math.max(0, ...items.map((item) => item.element.y + item.shift + item.height));
  return { height: Math.max(band.height, bottom + band.height - designed), items: items.map(({ height, shift, size }) => ({ height, shift, size })) };
}

/** Punto de la hoja ya crecida -> punto del diseño, para soltar un elemento donde se ve. */
export function toDesign(band: CanvasBand, flow: BandFlow, y: number): number {
  const passed = band.elements.map((element, index) => {
    const { height, shift } = flow.items[index];
    const top = element.y + shift;
    if (y < top) return 0;
    return y >= top + height ? shift + height - element.height : shift;
  });
  return round(Math.max(0, y - Math.max(0, ...passed)));
}
