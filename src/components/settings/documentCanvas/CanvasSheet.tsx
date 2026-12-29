"use client";

import { QrCode } from "lucide-react";
import { useState, type CSSProperties, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import { ZONE_INFO, type CanvasBox, type CanvasColumn, type CanvasElement, type CanvasLayout, type CanvasSelection, type CanvasZone, type EmployeeSamples } from "@/lib/documentCanvas/interface";
import { barcodeModules, encodeBarcode, QUIET_ZONE } from "@/lib/barcode";
import { DATA_PAD, dataRows, fixedBand, flowBand, signatureRows, toDesign } from "@/lib/documentCanvas/flow";
import { fillText, inkOn, keepInside, LINE_HEIGHT, minSizeOf, round, setZoneHeight, snapMove, updateElement, type Guides } from "@/lib/documentCanvas/layout";

/** Tipo de dato con el que la paleta arrastra un elemento nuevo. */
export const DRAG_TYPE = "application/x-canvas-element";
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
type Handle = (typeof HANDLES)[number];
const TEXT = "#1F2933";
const LINE = "#D9DEE3";
const MUTED = "#6B7887";

export type SheetBrand = { color: string; logoUrl: string | null; /** Solo RH. */ secondaryLogoUrl?: string | null };

/** Renglones de muestra: solo para ver las columnas. */
const SAMPLE_ROWS: Record<CanvasColumn["key"], string>[] = [
  { index: "1", satProductKey: "23271800", satUnitKey: "H87", order: "PV-00012", weight: "80.000", hazard: "No aplica", route: "OR000001 > DE000001", sku: "EL-7018-18", description: 'Electrodo E7018 1/8", caja de 20 kg', quantity: "4", unit: "CAJA", unitPrice: "$1,250.00", discount: "5%", taxes: "IVA 16%", subtotal: "$4,750.00" },
  { index: "2", satProductKey: "23131515", satUnitKey: "H87", order: "PV-00012", weight: "6.000", hazard: "No aplica", route: "OR000001 > DE000002", sku: "DC-412", description: 'Disco de corte 4 1/2" para acero inoxidable', quantity: "50", unit: "PZA", unitPrice: "$18.50", discount: "-", taxes: "IVA 16%", subtotal: "$925.00" },
];

const PLACE_ROWS = [
  ["Ubicación", "Remitente o destinatario", "Domicilio", "Salida o llegada", "Km"],
  ["Origen OR000001", "Mi Empresa · MEM010101AB1", "Av. Vallarta 120, JAL CP 44100", "15/01/2026 11:00", ""],
  ["Destino DE000001", "Aceros del Norte · ANO010101AB1", "Calle Hierro 120, JAL CP 45010", "15/01/2026 13:00", "35.50"],
];
/** Anchos de la tabla del PDF (PLACE_COLUMNS en el back). */
const PLACE_GRID = "14fr 30fr 31fr 16fr 9fr";
/** Lado del QR del SAT, igual que en el PDF. */
const SAT_QR = 86;

/** El código de barras tal como sale; null = trae letras que no se pueden (ñ, acentos). */
function Bars({ value }: { value: string }) {
  const bars = encodeBarcode(value);
  if (!bars) return <span className="text-error flex size-full items-center justify-center text-center text-[10px]">«{value}» no se puede en código de barras</span>;
  const starts = bars.map((_width, index) => bars.slice(0, index).reduce((sum, width) => sum + width, QUIET_ZONE));
  return (
    <svg viewBox={`0 0 ${barcodeModules(bars)} 10`} preserveAspectRatio="none" shapeRendering="crispEdges" className="size-full" aria-hidden="true">
      {bars.map((width, index) => (index % 2 ? null : <rect key={index} x={starts[index]} y={0} width={width} height={10} />))}
    </svg>
  );
}

/** Texto con **negritas**. */
function Rich({ text }: { text: string }) {
  return text.split("**").map((part, index) => (index % 2 ? <strong key={index}>{part}</strong> : <span key={index}>{part}</span>));
}

/** Tabla de datos de RH, con las líneas ya partidas como en el PDF. */
function DataTable({ element, rows, fill, scale }: { element: Extract<CanvasElement, { type: "data" }>; rows: [string, string][]; fill: string | null; scale: number }) {
  const table = dataRows(element, rows);
  return (
    <div style={{ fontSize: element.size * scale, lineHeight: LINE_HEIGHT, color: fill ? inkOn(fill) : TEXT, background: fill ?? undefined }}>
      {table.rows.map((row, index) => (
        <div key={index} className="flex" style={{ height: row.height * scale, paddingTop: DATA_PAD * scale, boxShadow: `inset 0 0 0 ${Math.max(0.5, scale * 0.5)}px #D9DEE6` }}>
          <div className="shrink-0 font-bold whitespace-pre" style={{ width: table.labelWidth * scale, paddingLeft: DATA_PAD * 2 * scale }}>
            {row.label.join("\n")}
          </div>
          <div className="min-w-0 whitespace-pre">{row.value.join("\n")}</div>
        </div>
      ))}
    </div>
  );
}

/** Firmas de RH: línea, leyenda y nombre. El último renglón, si no está completo, va centrado. */
function Signatures({ element, captions, scale }: { element: Extract<CanvasElement, { type: "signatures" }>; captions: string[]; scale: number }) {
  const { scale: letter, gap, boxWidth, rows } = signatureRows(element, captions);
  const px = (points: number) => points * scale;
  return rows.map((row, index) => (
    <div key={index} className="flex justify-center text-center" style={{ height: px(row.height), gap: px(gap), paddingTop: px(40 * letter), lineHeight: `${px(11 * letter)}px` }}>
      {row.boxes.map((box, position) => (
        <div key={position} className="shrink-0" style={{ width: px(boxWidth), borderTop: `${Math.max(0.5, px(0.8))}px solid ${TEXT}`, paddingTop: px(4 * letter) }}>
          <div className="whitespace-pre" style={{ fontSize: px(element.size), color: MUTED }}>
            {box.caption.join("\n")}
          </div>
          <div className="font-bold" style={{ fontSize: px(element.size * 0.94), color: TEXT }}>
            {box.name}
          </div>
        </div>
      ))}
    </div>
  ));
}

/** La hoja: zonas con sus elementos, que se seleccionan, se mueven y cambian de tamaño con el ratón. */
export default function CanvasSheet({
  layout,
  label,
  samples,
  zoneHints,
  scale,
  selection,
  brand,
  images,
  examples,
  values,
  onSelect,
  onChange,
  onDropElement,
}: {
  layout: CanvasLayout;
  /** Etiqueta: solo la zona Inicio, sin letreros. */
  label: boolean;
  /** RH: con ellos la hoja crece con su contenido, como en el PDF. */
  samples?: EmployeeSamples;
  zoneHints: Record<CanvasZone, string>;
  scale: number;
  selection: CanvasSelection;
  brand: SheetBrand;
  images: Record<string, string | null>;
  examples: Record<string, string>;
  /** Valores de ejemplo; null = ver las variables. */
  values: Record<string, string> | null;
  onSelect: (selection: CanvasSelection) => void;
  onChange: (update: (layout: CanvasLayout) => CanvasLayout, tag: string) => void;
  onDropElement: (zone: CanvasZone, payload: string, at: { x: number; y: number }) => void;
}) {
  const [guides, setGuides] = useState<{ zone: CanvasZone; lines: Guides } | null>(null);
  const { page, zones, table } = layout;
  // Medidas ya con el contenido; fuera de RH son las del diseño
  const flowOf = (zone: CanvasZone) => (samples && (zone === "intro" || zone === "closing") ? flowBand(zones[zone], values, samples) : fixedBand(zones[zone]));
  // La Carta Porte lleva dos QR: el del CFDI y el del complemento
  const codes = "idccp" in examples ? 2 : 1;
  const px = (points: number) => points * scale;
  const colorOf = (color: string) => (color === "brand" ? brand.color : color);
  // Un color de empresa muy claro no se lee como texto: el PDF usa gris oscuro
  const inkOf = (color: string) => (color === "brand" && inkOn(brand.color) !== "#FFFFFF" ? TEXT : colorOf(color));

  /** Sigue el puntero hasta soltarlo; todo el arrastre es un solo paso de deshacer. */
  const track = (event: ReactPointerEvent, onMove: (dx: number, dy: number, free: boolean, tag: string) => void) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const { clientX, clientY } = event;
    const tag = `drag-${event.timeStamp}`;
    let moved = false;
    const move = (next: PointerEvent) => {
      // Un clic con un temblor mínimo no mueve nada
      if (!moved && Math.hypot(next.clientX - clientX, next.clientY - clientY) < 3) return;
      moved = true;
      onMove((next.clientX - clientX) / scale, (next.clientY - clientY) / scale, next.altKey, tag);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      setGuides(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const startMove = (event: ReactPointerEvent, zone: CanvasZone, index: number) => {
    const element = zones[zone].elements[index];
    const others = zones[zone].elements.filter((_item, position) => position !== index);
    onSelect({ kind: "element", zone, index });
    track(event, (dx, dy, free, tag) => {
      const moved = { ...element, x: element.x + dx, y: element.y + dy };
      const snapped = free ? null : snapMove(moved, others, page.width, 5 / scale);
      setGuides(snapped ? { zone, lines: snapped.guides } : null);
      const next = keepInside({ ...moved, ...(snapped && { x: snapped.x, y: snapped.y }) }, page.width, zones[zone].height, minSizeOf(element.type));
      onChange((current) => updateElement(current, zone, index, next), tag);
    });
  };

  const startResize = (event: ReactPointerEvent, zone: CanvasZone, index: number, handle: Handle) => {
    const element = zones[zone].elements[index];
    const min = minSizeOf(element.type);
    const right = element.x + element.width;
    const bottom = element.y + element.height;
    track(event, (dx, dy, _free, tag) => {
      const box: CanvasBox = { x: element.x, y: element.y, width: element.width, height: element.height };
      if (handle.includes("e")) box.width = Math.min(Math.max(element.width + dx, min), page.width - element.x);
      if (handle.includes("s")) box.height = Math.min(Math.max(element.height + dy, min), zones[zone].height - element.y);
      if (handle.includes("w")) {
        box.x = Math.min(Math.max(element.x + dx, 0), right - min);
        box.width = right - box.x;
      }
      if (handle.includes("n")) {
        box.y = Math.min(Math.max(element.y + dy, 0), bottom - min);
        box.height = bottom - box.y;
      }
      const next = keepInside({ ...element, ...box }, page.width, zones[zone].height, min);
      onChange((current) => updateElement(current, zone, index, next), tag);
    });
  };

  const startZoneResize = (event: ReactPointerEvent, zone: CanvasZone) => {
    const { height } = zones[zone];
    // El pie se estira desde arriba
    track(event, (_dx, dy, _free, tag) => onChange((current) => setZoneHeight(current, zone, height + (zone === "footer" ? -dy : dy)), tag));
  };

  /** Mueve el borde entre dos columnas; la última crece hacia el margen libre. */
  const startColumnResize = (event: ReactPointerEvent, index: number) => {
    const { columns } = table;
    const total = columns.reduce((sum, column) => sum + column.width, 0);
    onSelect({ kind: "table" });
    track(event, (dx, _dy, _free, tag) => {
      const next = columns[index + 1];
      const room = next ? next.width - 16 : page.width - table.x - total;
      const delta = round(Math.min(Math.max(dx, 16 - columns[index].width), room));
      onChange(
        (current) => ({
          ...current,
          table: {
            ...current.table,
            columns: columns.map((column, position) =>
              position === index ? { ...column, width: round(column.width + delta) } : next && position === index + 1 ? { ...column, width: round(column.width - delta) } : column,
            ),
          },
        }),
        tag,
      );
    });
  };

  const drop = (event: DragEvent<HTMLElement>, zone: CanvasZone) => {
    const payload = event.dataTransfer.getData(DRAG_TYPE);
    if (!payload) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    onDropElement(zone, payload, { x: (event.clientX - box.left) / scale, y: toDesign(zones[zone], flowOf(zone), (event.clientY - box.top) / scale) });
  };

  const sample = values ?? examples;
  /** size = letra ya achicada para que quepa (solo RH). */
  const content = (element: CanvasElement, size?: number) => {
    switch (element.type) {
      case "text": {
        const text = values ? fillText(element.text, values) : element.text;
        return (
          <div
            className="size-full whitespace-pre-wrap"
            style={{
              fontSize: px(size ?? element.size),
              lineHeight: LINE_HEIGHT,
              fontWeight: element.bold ? 700 : 400,
              textAlign: element.align,
              color: inkOf(element.color),
              overflowWrap: "anywhere",
            }}
          >
            {text.trim() ? <Rich text={text} /> : <span className="opacity-50">{element.text.trim() || "Texto vacío"}</span>}
          </div>
        );
      }
      case "barcode": {
        const value = fillText(element.value, sample).trim();
        const size = element.showText ? Math.min(10, Math.max(5, element.height * 0.2)) : 0;
        return (
          <div className="flex size-full flex-col text-black">
            <div className="min-h-0 flex-1">{value ? <Bars value={value} /> : null}</div>
            {!!size && (
              <span className="block truncate text-center" style={{ fontSize: px(size), lineHeight: 1.15 }}>
                {value || element.value}
              </span>
            )}
          </div>
        );
      }
      case "qr":
        // Solo indica el lugar: el QR real sale en la vista previa
        return <QrCode className="mx-auto h-full w-auto max-w-full text-black" strokeWidth={1.5} aria-label="Código QR" />;
      case "logo": {
        const secondary = element.slot === "secondary";
        const url = secondary ? brand.secondaryLogoUrl : brand.logoUrl;
        return url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmada de R2 que caduca; next/image no aporta aquí
          <img src={url} alt="" draggable={false} className="size-full object-contain" style={{ objectPosition: `${element.align} top` }} />
        ) : (
          <div className="flex size-full items-center justify-center border border-dashed border-neutral-400 text-xs text-neutral-500">{secondary ? "Logo secundario" : "Logo"}</div>
        );
      }
      case "image": {
        const url = images[element.key];
        return url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmada de R2 que caduca; next/image no aporta aquí
          <img src={url} alt="" draggable={false} className="size-full object-contain" style={{ objectPosition: `${element.align} top` }} />
        ) : (
          <div className="flex size-full items-center justify-center border border-dashed border-neutral-400 text-xs text-neutral-500">Imagen</div>
        );
      }
      case "line":
        return <div className="size-full" style={{ background: colorOf(element.color) }} />;
      case "rect":
        return (
          <div className="size-full" style={{ background: element.fill ? colorOf(element.fill) : undefined, border: element.border ? `1px solid ${colorOf(element.border)}` : undefined }} />
        );
      case "data":
        return <DataTable element={element} rows={samples?.data ?? []} fill={element.fill ? colorOf(element.fill) : null} scale={scale} />;
      case "signatures":
        return <Signatures element={element} captions={samples?.signatures ?? []} scale={scale} />;
      case "fiscal": {
        const line = "bg-neutral-300 rounded-sm";
        return (
          <div className="flex size-full overflow-hidden" style={{ gap: px(8), fontSize: px(element.size), lineHeight: 1.25, color: "#6B7887" }}>
            {Array.from({ length: codes }, (_item, index) => (
              <QrCode key={index} className="shrink-0 text-black" style={{ width: px(SAT_QR), height: px(SAT_QR) }} strokeWidth={1.5} aria-hidden="true" />
            ))}
            <div className="flex min-w-0 flex-1 flex-col" style={{ gap: px(3) }}>
              {["Certificados y fecha de certificación", "Sello digital del CFDI", "Sello digital del SAT", "Cadena original del complemento de certificación"].map((title) => (
                <div key={title}>
                  <strong>{title}</strong>
                  <div className={line} style={{ height: px(element.size * 1.4), marginTop: px(2) }} />
                </div>
              ))}
            </div>
          </div>
        );
      }
      case "places": {
        const fill = element.fill ? colorOf(element.fill) : null;
        return (
          <div className="size-full overflow-hidden" style={{ fontSize: px(element.size), lineHeight: 1.25, color: TEXT }}>
            {PLACE_ROWS.map((row, position) => (
              <div
                key={row[0]}
                className={`grid ${position ? "" : "font-bold"}`}
                style={{ gridTemplateColumns: PLACE_GRID, background: position ? undefined : (fill ?? undefined), color: !position && fill ? inkOn(fill) : undefined, borderBottom: `1px solid ${LINE}` }}
              >
                {row.map((cell, index) => (
                  <span key={index} className={`truncate ${index === 4 ? "text-right" : ""}`} style={{ padding: `${px(3)}px ${px(4)}px` }}>
                    {cell}
                  </span>
                ))}
              </div>
            ))}
          </div>
        );
      }
      case "totals": {
        const fill = element.fill ? colorOf(element.fill) : null;
        const row = "flex justify-between";
        return (
          <div style={{ fontSize: px(element.size), color: TEXT }}>
            {[
              ["Subtotal", values?.subtotal || "$0.00"],
              ["IVA 16%", "$1,092.32"],
            ].map(([label, amount]) => (
              <div key={label} className={row} style={{ height: px(element.size * 1.55), padding: `${px(2)}px ${px(4)}px 0` }}>
                <span>{label}</span>
                <span>{amount}</span>
              </div>
            ))}
            <div
              className={`${row} items-center font-bold`}
              style={{
                marginTop: px(2),
                height: px(element.size * 2.2),
                fontSize: px(element.size * 1.1),
                padding: `0 ${px(4)}px`,
                background: fill ?? undefined,
                color: fill ? inkOn(fill) : TEXT,
                borderTop: fill ? undefined : `1px solid ${LINE}`,
              }}
            >
              <span>Total</span>
              <span>{values?.total || "$0.00"} MXN</span>
            </div>
          </div>
        );
      }
    }
  };

  const band = (zone: CanvasZone) => {
    const { elements } = zones[zone];
    const { height, items } = flowOf(zone);
    const lines = guides?.zone === zone ? guides.lines : null;
    // Las guías van a la altura a la que se ve lo que se mueve
    const guideShift = selection?.kind === "element" && selection.zone === zone ? (items[selection.index]?.shift ?? 0) : 0;
    const edge = zone === "footer" ? "top-0 -translate-y-1/2" : "bottom-0 translate-y-1/2";
    return (
      <section
        key={zone}
        aria-label={ZONE_INFO[zone].label}
        className="group/zone relative outline outline-dashed outline-1 -outline-offset-1 outline-sky-200"
        style={{ height: px(height) }}
        onDragOver={(event) => event.dataTransfer.types.includes(DRAG_TYPE) && event.preventDefault()}
        onDrop={(event) => drop(event, zone)}
      >
        {!label && <span
          title={zoneHints[zone]}
          className="absolute top-0 right-full mr-2 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap text-sky-900"
        >
          {ZONE_INFO[zone].label}
        </span>}
        {elements.map((element, index) => {
          const selected = selection?.kind === "element" && selection.zone === zone && selection.index === index;
          const style: CSSProperties = { left: px(element.x), top: px(element.y + items[index].shift), width: px(element.width), height: px(items[index].height) };
          return (
            <div
              key={index}
              className={`absolute cursor-move touch-none select-none ${selected ? "z-10 outline-2 outline-sky-500" : "outline-1 outline-transparent hover:outline-sky-400"} outline`}
              style={style}
              onPointerDown={(event) => startMove(event, zone, index)}
            >
              {/* Una línea de medio punto no se puede atinar: se agranda la zona sensible */}
              {(element.height < 6 || element.width < 6) && <span className="absolute -inset-1" />}
              {content(element, items[index].size)}
              {selected &&
                HANDLES.map((handle) => (
                  <span
                    key={handle}
                    className="absolute size-2 border border-sky-600 bg-white"
                    style={{
                      left: handle.includes("w") ? 0 : handle.includes("e") ? "100%" : "50%",
                      top: handle.includes("n") ? 0 : handle.includes("s") ? "100%" : "50%",
                      transform: "translate(-50%, -50%)",
                      cursor: `${handle}-resize`,
                    }}
                    onPointerDown={(event) => startResize(event, zone, index, handle)}
                  />
                ))}
            </div>
          );
        })}
        {lines?.x.map((x) => <span key={`x${x}`} className="pointer-events-none absolute inset-y-0 z-20 w-px bg-fuchsia-500" style={{ left: px(x) }} />)}
        {lines?.y.map((y) => <span key={`y${y}`} className="pointer-events-none absolute inset-x-0 z-20 h-px bg-fuchsia-500" style={{ top: px(y + guideShift) }} />)}
        {!label && <span
          title={`Alto de ${ZONE_INFO[zone].label}: arrastra`}
          className={`absolute left-1/2 z-10 h-2 w-14 -translate-x-1/2 cursor-ns-resize rounded-full border border-sky-500 bg-white opacity-60 hover:opacity-100 ${edge}`}
          onPointerDown={(event) => startZoneResize(event, zone)}
        />}
      </section>
    );
  };

  const headFill = table.headerFill ? colorOf(table.headerFill) : null;
  const cell = (column: CanvasColumn): CSSProperties => ({
    width: px(column.width),
    padding: `${px(3)}px ${px(4)}px`,
    textAlign: column.align,
    borderLeft: table.borders === "grid" ? `1px solid ${LINE}` : undefined,
  });

  const sheet = "relative mx-auto flex shrink-0 flex-col bg-white shadow-lg";
  const sheetStyle: CSSProperties = { width: px(page.width), minHeight: px(page.height), fontFamily: "Helvetica, Arial, sans-serif", color: TEXT };
  if (label) {
    return (
      <div className={sheet} style={sheetStyle} onPointerDown={() => onSelect(null)}>
        {band("intro")}
      </div>
    );
  }
  return (
    <div
      className={sheet}
      style={sheetStyle}
      onPointerDown={() => onSelect(null)}
    >
      {band("header")}
      {band("intro")}
      {table.columns.length > 0 && <section
        aria-label="Renglones"
        className={`relative cursor-pointer outline ${selection?.kind === "table" ? "outline-2 outline-sky-500" : "outline-1 outline-transparent hover:outline-sky-400"}`}
        style={{ marginLeft: px(table.x), width: px(table.columns.reduce((sum, column) => sum + column.width, 0)), fontSize: px(table.size), lineHeight: 1.25 }}
        onPointerDown={(event) => {
          event.stopPropagation();
          onSelect({ kind: "table" });
        }}
      >
        <div className="flex font-bold" style={{ background: headFill ?? undefined, color: headFill ? inkOn(headFill) : TEXT, borderBottom: headFill ? undefined : `1px solid ${TEXT}` }}>
          {table.columns.map((column, index) => (
            <div key={column.key} className="relative shrink-0 truncate" style={cell(column)}>
              {column.label || "\u00a0"}
              <span
                title="Arrastra para cambiar el ancho"
                className="absolute inset-y-0 right-0 w-1.5 cursor-col-resize touch-none hover:bg-sky-400"
                onPointerDown={(event) => startColumnResize(event, index)}
              />
            </div>
          ))}
        </div>
        {SAMPLE_ROWS.map((row, position) => (
          <div
            key={row.index}
            className="flex"
            style={{ background: table.striped && position % 2 ? "#F6F7F9" : undefined, borderBottom: table.borders === "none" ? undefined : `1px solid ${LINE}` }}
          >
            {table.columns.map((column) => (
              <div key={column.key} className="shrink-0" style={cell(column)}>
                {row[column.key]}
              </div>
            ))}
          </div>
        ))}
        <p className="py-1 text-center text-[10px] text-neutral-400">Aquí van todos los renglones del documento</p>
      </section>}
      {band("closing")}
      <div className="flex-1" />
      {band("footer")}
    </div>
  );
}
