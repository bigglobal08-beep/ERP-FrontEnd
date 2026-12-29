import {
  CANVAS_ZONES,
  COLUMN_LABELS,
  type CanvasBox,
  type CanvasColumn,
  type CanvasColumnKey,
  type CanvasElement,
  type CanvasElementType,
  type CanvasLayout,
  type CanvasZone,
  type ICanvasGroup,
  type ICanvasImage,
} from "./interface";

/** Interlineado del PDF (LINE_HEIGHT en el back): el lienzo usa el mismo. */
export const LINE_HEIGHT = 1.3;
const POINTS_PER_MM = 72 / 25.4;
export const MIN_SIZE = 4;
/** Un renglón o recuadro puede ser tan delgado como una línea. */
export const minSizeOf = (type: CanvasElementType) => (type === "line" || type === "rect" ? 0.5 : MIN_SIZE);

export const round = (value: number) => Math.round(value * 100) / 100;
export const toMm = (points: number) => Math.round((points / POINTS_PER_MM) * 10) / 10;
export const toPoints = (mm: number) => round(mm * POINTS_PER_MM);
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/** Papeles, en puntos y en vertical. */
export const PAPERS = [
  { key: "letter", label: "Carta", width: 612, height: 792 },
  { key: "half", label: "Media carta", width: 396, height: 612 },
  { key: "oficio", label: "Oficio", width: 612, height: 963.78 },
  { key: "a4", label: "A4", width: 595.28, height: 841.89 },
] as const;
/** Etiquetas comunes, en puntos. */
export const LABEL_SIZES = [
  [80, 50],
  [100, 50],
  [100, 150],
  [70, 30],
  [50, 25],
  [40, 25],
].map(([width, height]) => ({ key: `${width}x${height}`, label: `${width} × ${height} mm`, width: round(width * POINTS_PER_MM), height: round(height * POINTS_PER_MM) }));
/** Cuántas letras caben en un código de barras para que la impresora lo saque legible (barra de 0.25 mm). */
export const barcodeCapacity = (width: number) => Math.max(0, Math.floor((width / (0.25 * POINTS_PER_MM) - 55) / 11));

export function paperOf({ width, height }: CanvasLayout["page"]): { key: string; landscape: boolean } {
  const near = (a: number, b: number) => Math.abs(a - b) < 1;
  const upright = PAPERS.find((paper) => near(paper.width, width) && near(paper.height, height));
  if (upright) return { key: upright.key, landscape: false };
  const turned = PAPERS.find((paper) => near(paper.width, height) && near(paper.height, width));
  return turned ? { key: turned.key, landscape: true } : { key: "custom", landscape: width > height };
}

/** Cambia la medida de una etiqueta: todo se acomoda a lo ancho y a lo alto. */
export function resizeLabel(layout: CanvasLayout, width: number, height: number): CanvasLayout {
  const wide = width / layout.page.width;
  const tall = height / layout.page.height;
  const elements = layout.zones.intro.elements.map((element): CanvasElement => {
    const min = minSizeOf(element.type);
    const box = keepInside({ ...element, x: element.x * wide, y: element.y * tall, width: element.width * wide, height: element.height * tall }, width, height, min);
    return box.type === "text" ? { ...box, size: clamp(Math.round(box.size * Math.min(wide, tall) * 10) / 10, 5, 72) } : box;
  });
  return { ...layout, page: { width: round(width), height: round(height) }, zones: { ...layout.zones, intro: { height: round(height), elements } } };
}

/** Cambia el papel y acomoda el contenido a lo ancho; las letras se ajustan a medias para que sigan leyéndose. */
export function resizePage(layout: CanvasLayout, width: number, height: number): CanvasLayout {
  const ratio = width / layout.page.width;
  const font = (size: number, min: number, max: number) => clamp(Math.round(size * Math.sqrt(ratio) * 10) / 10, min, max);
  const fit = (element: CanvasElement): CanvasElement => {
    // Una línea vertical conserva su grosor
    const thin = element.width < 6;
    const next = thin ? element.width : round(element.width * ratio);
    const box = { x: round(Math.min(element.x * ratio, width - next)), width: next };
    if (element.type === "text") return { ...element, ...box, size: font(element.size, 5, 72) };
    if (element.type === "totals") return { ...element, ...box, size: font(element.size, 6, 16) };
    if (element.type === "data" || element.type === "signatures") return { ...element, ...box, size: font(element.size, 5, 16) };
    if (element.type === "places") return { ...element, ...box, size: font(element.size, 5, 12) };
    return element.type === "fiscal" ? { ...element, ...box, size: font(element.size, 5, 9) } : { ...element, ...box };
  };
  const zones = { ...layout.zones };
  for (const zone of CANVAS_ZONES) zones[zone] = { ...zones[zone], elements: zones[zone].elements.map(fit) };
  const { table } = layout;
  return {
    page: { width: round(width), height: round(height) },
    zones,
    table: { ...table, size: font(table.size, 5, 14), x: round(table.x * ratio), columns: table.columns.map((column) => ({ ...column, width: Math.max(16, Math.floor(column.width * ratio * 100) / 100) })) },
  };
}

export function updateElement(layout: CanvasLayout, zone: CanvasZone, index: number, element: CanvasElement): CanvasLayout {
  const band = layout.zones[zone];
  return { ...layout, zones: { ...layout.zones, [zone]: { ...band, elements: band.elements.map((item, position) => (position === index ? element : item)) } } };
}
export function setElements(layout: CanvasLayout, zone: CanvasZone, elements: CanvasElement[]): CanvasLayout {
  return { ...layout, zones: { ...layout.zones, [zone]: { ...layout.zones[zone], elements } } };
}
/** Una zona no puede ser más baja que lo que contiene. */
export function setZoneHeight(layout: CanvasLayout, zone: CanvasZone, height: number): CanvasLayout {
  const band = layout.zones[zone];
  const needed = Math.max(0, ...band.elements.map((element) => element.y + element.height));
  return { ...layout, zones: { ...layout.zones, [zone]: { ...band, height: round(clamp(height, needed, layout.page.height)) } } };
}

/** Deja la caja dentro del papel y de su zona. */
export function keepInside<T extends CanvasBox>(box: T, pageWidth: number, zoneHeight: number, min = MIN_SIZE): T {
  const width = clamp(box.width, min, pageWidth);
  const height = clamp(box.height, min, Math.max(zoneHeight, min));
  return { ...box, width: round(width), height: round(height), x: round(clamp(box.x, 0, pageWidth - width)), y: round(clamp(box.y, 0, zoneHeight - height)) };
}

export type Guides = { x: number[]; y: number[] };
/** Acerca un borde o el centro de la caja a los de otros elementos; regresa las líneas guía que tocó. */
export function snapMove(box: CanvasBox, others: CanvasBox[], pageWidth: number, tolerance: number): { x: number; y: number; guides: Guides } {
  const axis = (start: number, size: number, targets: number[]) => {
    let best: { delta: number; at: number } | null = null;
    for (const offset of [0, size / 2, size]) {
      for (const at of targets) {
        const delta = at - (start + offset);
        if (Math.abs(delta) <= tolerance && (!best || Math.abs(delta) < Math.abs(best.delta))) best = { delta, at };
      }
    }
    return best;
  };
  const x = axis(box.x, box.width, [pageWidth / 2, ...others.flatMap((item) => [item.x, item.x + item.width / 2, item.x + item.width])]);
  const y = axis(box.y, box.height, others.flatMap((item) => [item.y, item.y + item.height / 2, item.y + item.height]));
  return { x: box.x + (x?.delta ?? 0), y: box.y + (y?.delta ?? 0), guides: { x: x ? [x.at] : [], y: y ? [y.at] : [] } };
}

/** Imagen a su proporción, en una caja de unos 5 × 3 cm. */
export function imageElement({ key, width, height }: ICanvasImage): CanvasElement {
  const scale = Math.min(140 / width, 85 / height);
  return { type: "image", key, x: 0, y: 0, width: round(Math.max(MIN_SIZE, width * scale)), height: round(Math.max(MIN_SIZE, height * scale)), align: "left" };
}
export const imageKeys = (layout: CanvasLayout) =>
  CANVAS_ZONES.flatMap((zone) => layout.zones[zone].elements.flatMap((element) => (element.type === "image" ? [element.key] : [])));

/** Textos de RH de largo variable: ocupan el ancho de la hoja. */
const LONG_TEXT = /\{(textoInicial|textoFinal|avisoTrabajador|manifestacion|determinacion|observaciones)\}/;

export function newElement(type: Exclude<CanvasElementType, "image">, text = "Texto"): CanvasElement {
  switch (type) {
    case "text": {
      if (LONG_TEXT.test(text)) return { type, x: 0, y: 0, width: 516, height: 14, text, size: 10.5, bold: false, align: "left", color: "#1F2933" };
      const wide = text.includes("_datos}") || text.includes("{notas}") || text.includes("{condiciones}") || text.includes("{entregar_en}");
      return { type, x: 0, y: 0, width: wide ? 230 : 150, height: wide ? 38 : 13, text, size: 9, bold: false, align: "left", color: "#1F2933" };
    }
    case "barcode":
      return { type, x: 0, y: 0, width: 200, height: 50, value: text.startsWith("{") ? text : "{folio}", showText: true };
    case "qr":
      return { type, x: 0, y: 0, width: 70, height: 70, value: text.startsWith("{") ? text : "{folio}" };
    case "logo":
      return { type, x: 0, y: 0, width: 130, height: 44, align: "left" };
    case "line":
      return { type, x: 0, y: 0, width: 200, height: 0.75, color: "#6B7887" };
    case "rect":
      return { type, x: 0, y: 0, width: 200, height: 50, fill: "#F6F7F9", border: null };
    case "totals":
      return { type, x: 0, y: 0, width: 210, height: 56, size: 9, fill: "brand" };
    case "fiscal":
      return { type, x: 0, y: 0, width: 530, height: 124, size: 6 };
    case "places":
      return { type, x: 0, y: 0, width: 530, height: 54, size: 7.5, fill: "brand" };
    case "data":
      return { type, x: 0, y: 0, width: 516, height: 63, size: 10, fill: "#F5F7FA" };
    case "signatures":
      return { type, x: 0, y: 0, width: 516, height: 85, size: 9, perRow: 3 };
  }
}

/** Agrega un elemento centrado en el punto (o abajo de lo que ya hay) y hace crecer la zona si no cabe. label = es una etiqueta. */
export function addElement(layout: CanvasLayout, zone: CanvasZone, element: CanvasElement, label: boolean, at?: { x: number; y: number }): CanvasLayout {
  const band = layout.zones[zone];
  const width = Math.min(element.width, layout.page.width);
  if (label) {
    // La etiqueta no crece: el elemento entra a la medida de lo que hay
    const tall = Math.min(element.height, band.height);
    const box = { ...element, width, height: tall, x: at ? at.x - width / 2 : 8, y: at ? at.y - tall / 2 : 8 };
    return setElements(layout, zone, [...band.elements, keepInside(box, layout.page.width, band.height, minSizeOf(element.type))]);
  }
  const y = at ? Math.max(0, at.y - element.height / 2) : Math.min(8, Math.max(0, band.height - element.height));
  const height = Math.max(band.height, round(y + element.height));
  const placed = keepInside({ ...element, width, x: at ? at.x - width / 2 : 40, y }, layout.page.width, height, minSizeOf(element.type));
  return { ...layout, zones: { ...layout.zones, [zone]: { height, elements: [...band.elements, placed] } } };
}

/** Prende o apaga una columna; el ancho sale de la descripción, o regresa a ella. */
export function toggleColumn(layout: CanvasLayout, key: CanvasColumnKey, label: string): CanvasLayout {
  const { table } = layout;
  const exists = table.columns.find((column) => column.key === key);
  const right = ["quantity", "unitPrice", "discount", "subtotal", "weight"].includes(key);
  const width = exists ? exists.width : key === "index" ? 22 : 56;
  const shift = exists ? width : -width;
  const columns: CanvasColumn[] = exists ? table.columns.filter((column) => column.key !== key) : [...table.columns, { key, label, width, align: right ? "right" : "left" }];
  return { ...layout, table: { ...table, columns: columns.map((column) => (column.key === "description" ? { ...column, width: Math.max(40, round(column.width + shift)) } : column)) } };
}

/** Lo obligatorio (del SAT, o de cada documento de RH) que le falta al diseño. variable = se agrega como texto; si no, es un bloque o una columna. */
export function missingRequired(layout: CanvasLayout, group: ICanvasGroup): { key: string; label: string; variable: boolean }[] {
  const { intro, closing } = layout.zones;
  const visible = [...intro.elements, ...closing.elements].filter((element) => !element.onlyIf);
  const shown = new Set(visible.flatMap((element) => (element.type === "text" ? [...element.text.matchAll(VARIABLE)].map((match) => match[1]) : [])));
  const used = new Set<string>(layout.table.columns.map((column) => column.key));
  return [
    ...group.requiredElements.filter(({ type }) => !visible.some((element) => element.type === type)).map(({ type, label }) => ({ key: type, label, variable: false })),
    ...group.requiredVariables.filter((key) => !shown.has(key)).map((key) => ({ key, label: group.variables.find((item) => item.key === key)?.label ?? key, variable: true })),
    ...group.requiredColumns.filter((key) => !used.has(key)).map((key) => ({ key: `column-${key}`, label: `Columna ${COLUMN_LABELS[key]}`, variable: false })),
  ];
}

/** RH: menos ancho por firma no deja leer el nombre (MIN_SIGNATURE en el back). */
const MIN_SIGNATURE = 70;
/** RH: bloque demasiado angosto para leerse; el back no deja guardarlo. null = todo bien. */
export function narrowIssue(layout: CanvasLayout, group: ICanvasGroup): string | null {
  for (const element of CANVAS_ZONES.flatMap((zone) => layout.zones[zone].elements)) {
    const required = group.requiredElements.find((item) => item.type === element.type);
    if (required && element.width < required.minWidth) return `«${required.label}» es muy angosto para leerse: dale al menos ${Math.ceil(toMm(required.minWidth))} mm de ancho.`;
    if (tooManySignatures(element)) return "«Firmas» lleva demasiadas por renglón para su ancho: pon menos o hazlas más anchas.";
  }
  return null;
}
export const tooManySignatures = (element: CanvasElement) => element.type === "signatures" && element.width / element.perRow < MIN_SIGNATURE;

export const VARIABLE = /\{([^{}\s]+)\}/g;
/** Igual que en el PDF: un renglón con variables, todas vacías, no sale. */
export const fillText = (source: string, values: Record<string, string>) =>
  source
    .split("\n")
    .filter((line) => {
      const keys = [...line.matchAll(VARIABLE)].map((match) => match[1]);
      return !keys.length || keys.some((key) => values[key]);
    })
    .map((line) => line.replace(VARIABLE, (whole, key: string) => values[key] ?? whole))
    .join("\n");

/** Color con el que se lee un texto encima. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#1A1F26" : "#FFFFFF";
}
