"use client";

import { Eraser } from "lucide-react";
import { useImperativeHandle, useRef, useState, type PointerEvent, type ReactNode, type Ref } from "react";
import { SIGNATURE_HEIGHT, SIGNATURE_WIDTH } from "@/lib/portal/interface";

// Tinta oscura fija a propósito: la firma se imprime en los formatos (fondo blanco), no depende del tema
const INK = "#111827";

export interface SignatureCanvasHandle {
  /** PNG de lo dibujado (null si no se pudo generar). */
  toBlob: () => Promise<Blob | null>;
  /** PNG en data URL sin los bordes vacíos y a lo más maxWidth de ancho (null si no hay trazo). */
  toTrimmedDataUrl: (maxWidth?: number) => string | null;
  clear: () => void;
}

// Margen que se deja alrededor del trazo al recortar
const TRIM_PADDING = 8;

/** Copia del trazo sin los bordes transparentes, escalada para que no pase de maxWidth. */
function trimmedDataUrl(canvas: HTMLCanvasElement, maxWidth: number): string | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const { width, height } = canvas;
  const pixels = context.getImageData(0, 0, width, height).data;
  let top = height;
  let left = width;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] === 0) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right < 0) return null;
  left = Math.max(0, left - TRIM_PADDING);
  top = Math.max(0, top - TRIM_PADDING);
  const cropWidth = Math.min(width, right + TRIM_PADDING + 1) - left;
  const cropHeight = Math.min(height, bottom + TRIM_PADDING + 1) - top;
  const scale = Math.min(1, maxWidth / cropWidth);
  const output = document.createElement("canvas");
  output.width = Math.max(1, Math.round(cropWidth * scale));
  output.height = Math.max(1, Math.round(cropHeight * scale));
  output.getContext("2d")?.drawImage(canvas, left, top, cropWidth, cropHeight, 0, 0, output.width, output.height);
  return output.toDataURL("image/png");
}

/**
 * Lienzo para dibujar la firma con mouse, dedo o lápiz. PNG de 600 x 200 con fondo transparente. Lo usan Mi firma y
 * "Firmar aquí" de las actas y Visitantes. actions: botones extra junto a Limpiar (clearLabel cambia su texto).
 */
export default function SignatureCanvas({
  ref,
  label = "Lienzo para dibujar tu firma",
  onInkChange,
  actions,
  clearLabel = "Limpiar",
}: {
  ref?: Ref<SignatureCanvasHandle>;
  label?: string;
  onInkChange?: (hasInk: boolean) => void;
  actions?: (hasInk: boolean) => ReactNode;
  clearLabel?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  const setInk = (value: boolean) => {
    setHasInk(value);
    onInkChange?.(value);
  };

  // Coordenadas del lienzo: en pantalla puede verse más chico que sus 600 x 200 px
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const { x, y } = point(event);
    context.strokeStyle = INK;
    context.fillStyle = INK;
    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    // Un punto suelto también cuenta (ej. el punto de una i)
    context.beginPath();
    context.arc(x, y, 1.5, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(x, y);
    if (!hasInk) setInk(true);
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    const { x, y } = point(event);
    context.lineTo(x, y);
    context.stroke();
  };

  const end = () => {
    drawing.current = false;
  };

  const clear = () => {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setInk(false);
  };

  useImperativeHandle(ref, () => ({
    toBlob: () =>
      new Promise<Blob | null>((resolve) => {
        const canvas = canvasRef.current;
        if (!canvas) resolve(null);
        else canvas.toBlob(resolve, "image/png");
      }),
    toTrimmedDataUrl: (maxWidth = SIGNATURE_WIDTH) => (canvasRef.current ? trimmedDataUrl(canvasRef.current, maxWidth) : null),
    clear,
  }));

  return (
    <div className="flex flex-col gap-2">
      {/* Fondo blanco solo en pantalla (el PNG queda transparente); touch-none evita que el dedo mueva la página */}
      <canvas
        ref={canvasRef}
        width={SIGNATURE_WIDTH}
        height={SIGNATURE_HEIGHT}
        aria-label={label}
        className="rounded-box border-base-300 aspect-[3/1] w-full max-w-[600px] cursor-crosshair touch-none border bg-white"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={end}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={clear} disabled={!hasInk}>
          <Eraser className="size-4" aria-hidden="true" />
          {clearLabel}
        </button>
        {actions?.(hasInk)}
      </div>
    </div>
  );
}
