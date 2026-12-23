"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export interface ChartCategory {
  key: string;
  // Texto corto del eje
  label: string;
  // Título del detalle y de la tabla (por defecto, label)
  title?: string;
  // Datos extra que solo salen en el detalle y en la tabla
  details?: { label: string; value: string }[];
}

export interface ChartSeries {
  key: string;
  label: string;
  // Color fijo de la serie: var(--chart-1) a var(--chart-7) de globals.css
  color: string;
  // Uno por categoría. null = sin dato: no se dibuja (nunca se toma como 0)
  values: (number | null)[];
}

const AXIS_WIDTH = 44;
const TOP = 22;
const RIGHT = 12;
const LABEL_HEIGHT = 24;
const KEY_HEIGHT = 12;
const TIP_WIDTH = 200;
const MAX_BAR = 24;
const GAP = 2;

const axisNumber = new Intl.NumberFormat("es-MX", { notation: "compact", maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1 });
const formatAxis = (value: number) => (Math.abs(value) >= 10_000 ? axisNumber : plain).format(value);

/** Paso "redondo" (1, 2 o 5 por una potencia de 10) para unas 4 divisiones. */
function niceStep(span: number, integers: boolean) {
  const raw = span / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].find((factor) => factor * power >= raw) ?? 10) * power;
  return integers ? Math.max(1, step) : step;
}

function scaleOf(values: number[], type: "bar" | "line", minSpan: number, max: number | undefined, integers: boolean) {
  let high = Math.max(...values);
  // Las barras siempre arrancan en 0; la línea se acerca a sus datos, pero no menos de minSpan para no exagerar cambios
  let low = type === "bar" ? 0 : Math.min(...values);
  if (high - low < minSpan) {
    if (type === "bar") high = low + minSpan;
    else {
      high = Math.min(high + (minSpan - (high - low)) / 2, max ?? Infinity);
      low = Math.max(0, high - minSpan);
      if (high - low < minSpan) high = low + minSpan;
    }
  }
  const step = niceStep(high - low, integers);
  const from = Math.floor(low / step + 1e-9) * step;
  const to = Math.ceil(high / step - 1e-9) * step;
  const ticks = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step);
  return { from, to, ticks };
}

/** Barra con las esquinas de arriba redondeadas y la base recta. */
function barPath(x: number, y: number, width: number, height: number) {
  const radius = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + width - radius}Q${x + width},${y} ${x + width},${y + radius}V${y + height}Z`;
}

/** La serie se reconoce por su número (igual en la leyenda, bajo cada barra y en el detalle), no solo por el color. */
function SeriesMark({ color, type }: { color: string; type: "bar" | "line" }) {
  return (
    <span
      className={`inline-block shrink-0 ${type === "line" ? "h-0.5 w-3" : "size-2.5 rounded-xs"}`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    />
  );
}

/**
 * Gráfica de barras (agrupadas si hay varias series) o de línea, en SVG y sin librerías. Se ajusta al ancho; si las
 * barras no caben, se desplaza solo dentro de su recuadro. El detalle sale con el cursor, al tocar o con las flechas
 * del teclado, y "Ver tabla" muestra todos los números.
 */
export default function Chart({
  type,
  title,
  categoryLabel,
  categories,
  series,
  format = plain.format,
  height = 220,
  minSpan = 4,
  max,
  integers = true,
  emptyMessage,
}: {
  type: "bar" | "line";
  // Nombre de la gráfica para lectores de pantalla
  title: string;
  // Encabezado de la primera columna de la tabla (Mes, Periodo...)
  categoryLabel: string;
  categories: ChartCategory[];
  series: ChartSeries[];
  format?: (value: number) => string;
  height?: number;
  // Rango mínimo del eje, para que cambios chicos no se vean enormes
  minSpan?: number;
  // Tope natural del dato (100 en porcentajes)
  max?: number;
  integers?: boolean;
  emptyMessage: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  // Categoría señalada y dónde se dibuja su detalle (dentro del recuadro visible)
  const [active, setActive] = useState<{ index: number; left: number } | null>(null);

  const values = series.flatMap((item) => item.values.filter((value): value is number => value !== null));
  // Barras todas en 0 = no hubo nada que contar; en una línea, 0 sí es un dato
  const empty = !categories.length || !values.length || (type === "bar" && values.every((value) => value === 0));

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box);
    return () => observer.disconnect();
  }, [empty]);

  if (empty) return <p className="text-base-content/70 py-10 text-center text-sm">{emptyMessage}</p>;

  const count = series.length;
  const withKeys = count > 1;
  const minBand = count > 1 ? count * 9 + 6 : 14;
  const width = Math.max(boxWidth, AXIS_WIDTH + RIGHT + categories.length * minBand);
  const plotWidth = width - AXIS_WIDTH - RIGHT;
  const band = plotWidth / categories.length;
  const bottom = TOP + height;
  const { from, to, ticks } = scaleOf(values, type, minSpan, max, integers);
  const y = (value: number) => bottom - ((value - from) / (to - from)) * height;
  const center = (index: number) => AXIS_WIDTH + band * (index + 0.5);
  // Si las etiquetas no caben, se escribe una de cada tantas
  const labelStep = Math.ceil((Math.max(...categories.map((item) => item.label.length)) * 6.5 + 6) / band);
  const barWidth = Math.min(MAX_BAR, (band * 0.85 - GAP * (count - 1)) / count);
  const groupWidth = barWidth * count + GAP * (count - 1);

  const show = (index: number) => {
    const scroll = boxRef.current?.scrollLeft ?? 0;
    const at = center(index) - scroll;
    const left = at > boxWidth / 2 ? at - band / 2 - TIP_WIDTH - 4 : at + band / 2 + 4;
    setActive({ index, left: Math.max(0, Math.min(left, boxWidth - TIP_WIDTH)) });
  };

  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - AXIS_WIDTH;
    show(Math.max(0, Math.min(categories.length - 1, Math.floor(x / band))));
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === "Escape") return setActive(null);
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(categories.length - 1, (active?.index ?? (move > 0 ? -1 : categories.length)) + move));
    const box = boxRef.current;
    if (box && (center(next) < box.scrollLeft + band || center(next) > box.scrollLeft + boxWidth - band)) {
      box.scrollLeft = center(next) - boxWidth / 2;
    }
    show(next);
  };

  // Al cambiar los filtros puede haber menos categorías que la señalada
  const current = active ? categories[active.index] : undefined;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {withKeys && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {series.map((item, index) => (
            <li key={item.key} className="flex items-center gap-1.5">
              <SeriesMark color={item.color} type={type} />
              <span>
                {index + 1}. {item.label}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <div ref={boxRef} className="overflow-x-auto overflow-y-hidden" onScroll={() => active && show(active.index)}>
          {boxWidth === 0 ? (
            <div style={{ height: bottom + LABEL_HEIGHT + (withKeys ? KEY_HEIGHT : 0) }} />
          ) : (
            <svg
              width={width}
              height={bottom + LABEL_HEIGHT + (withKeys ? KEY_HEIGHT : 0)}
              role="img"
              tabIndex={0}
              aria-label={`${title}. Usa las flechas izquierda y derecha para ver cada dato, o abre la tabla.`}
              className="focus-visible:outline-base-content/50 block focus-visible:outline-2 focus-visible:-outline-offset-2"
              onPointerMove={onPointer}
              onPointerDown={onPointer}
              // Al tocar, el detalle se queda hasta tocar fuera
              onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
              onBlur={() => setActive(null)}
              onKeyDown={onKeyDown}
            >
              {ticks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={AXIS_WIDTH}
                    x2={width - RIGHT}
                    y1={y(tick)}
                    y2={y(tick)}
                    className={tick === from ? "stroke-base-content/30" : "stroke-base-content/10"}
                  />
                  <text x={AXIS_WIDTH - 8} y={y(tick) + 4} textAnchor="end" className="fill-base-content/70 text-[11px] tabular-nums">
                    {formatAxis(tick)}
                  </text>
                </g>
              ))}

              {active && current && type === "bar" && (
                <rect x={center(active.index) - band / 2} y={TOP} width={band} height={height} className="fill-base-content/5" />
              )}
              {active && current && type === "line" && (
                <line x1={center(active.index)} x2={center(active.index)} y1={TOP} y2={bottom} className="stroke-base-content/40" />
              )}

              {categories.map((category, index) => (
                <g key={category.key}>
                  {index % labelStep === 0 && (
                    <text
                      x={center(index)}
                      y={bottom + (withKeys ? KEY_HEIGHT : 0) + 16}
                      textAnchor="middle"
                      className="fill-base-content/70 text-[11px]"
                    >
                      {category.label}
                    </text>
                  )}
                  {type === "bar" &&
                    series.map((item, position) => {
                      const value = item.values[index];
                      const x = center(index) - groupWidth / 2 + position * (barWidth + GAP);
                      return (
                        <g key={item.key}>
                          {!!value && <path d={barPath(x, y(value), barWidth, bottom - y(value))} fill={item.color} />}
                          {withKeys && (
                            <text x={x + barWidth / 2} y={bottom + 10} textAnchor="middle" className="fill-base-content/60 text-[9px]">
                              {position + 1}
                            </text>
                          )}
                        </g>
                      );
                    })}
                </g>
              ))}

              {type === "line" &&
                series.map((item) => {
                  // Un hueco (null) corta la línea
                  const path = item.values
                    .map((value, index) =>
                      value === null ? "" : `${index > 0 && item.values[index - 1] !== null ? "L" : "M"}${center(index)},${y(value)}`,
                    )
                    .join("");
                  const last = item.values.findLastIndex((value) => value !== null);
                  const lastValue = item.values[last];
                  return (
                    <g key={item.key}>
                      <path d={path} fill="none" stroke={item.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                      {item.values.map(
                        (value, index) =>
                          value !== null && (
                            <circle
                              key={categories[index].key}
                              cx={center(index)}
                              cy={y(value)}
                              r={active?.index === index ? 6 : 4}
                              fill={item.color}
                              strokeWidth={2}
                              className="stroke-base-100"
                            />
                          ),
                      )}
                      {/* Solo se rotula el último dato; los demás, en el detalle y en la tabla */}
                      {typeof lastValue === "number" && (
                        <text
                          x={center(last)}
                          y={y(lastValue) - 10}
                          textAnchor={center(last) > width - 40 ? "end" : "middle"}
                          className="fill-base-content text-xs font-semibold"
                        >
                          {format(lastValue)}
                        </text>
                      )}
                    </g>
                  );
                })}
            </svg>
          )}
        </div>

        {active && current && (
          <div
            role="status"
            className="border-base-300 bg-base-100 rounded-box pointer-events-none absolute top-1 z-10 border p-2 text-xs shadow-md"
            style={{ left: active.left, width: TIP_WIDTH }}
          >
            <p className="mb-1 font-medium">{current.title ?? current.label}</p>
            <ul className="flex flex-col gap-0.5">
              {series.map((item, index) => {
                const value = item.values[active.index];
                return (
                  <li key={item.key} className="flex items-center gap-1.5">
                    <SeriesMark color={item.color} type="line" />
                    <span className="text-base-content/70 min-w-0 flex-1">
                      {withKeys && `${index + 1}. `}
                      {item.label}
                    </span>
                    <span className="font-semibold tabular-nums">{value === null ? "—" : format(value)}</span>
                  </li>
                );
              })}
              {current.details?.map((detail) => (
                <li key={detail.label} className="flex justify-between gap-2">
                  <span className="text-base-content/70">{detail.label}</span>
                  <span className="tabular-nums">{detail.value}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <details>
        <summary className="link link-hover text-base-content/70 w-fit text-xs">Ver tabla</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="table table-xs">
            <thead>
              <tr>
                <th scope="col">{categoryLabel}</th>
                {series.map((item) => (
                  <th key={item.key} scope="col" className="text-right">
                    {item.label}
                  </th>
                ))}
                {categories[0].details?.map((detail) => (
                  <th key={detail.label} scope="col" className="text-right">
                    {detail.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((category, index) => (
                <tr key={category.key}>
                  <th scope="row" className="font-normal whitespace-nowrap">
                    {category.title ?? category.label}
                  </th>
                  {series.map((item) => {
                    const value = item.values[index];
                    return (
                      <td key={item.key} className="text-right tabular-nums">
                        {value === null ? "—" : format(value)}
                      </td>
                    );
                  })}
                  {category.details?.map((detail) => (
                    <td key={detail.label} className="text-right tabular-nums">
                      {detail.value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
