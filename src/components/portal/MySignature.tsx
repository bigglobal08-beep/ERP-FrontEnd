"use client";

import { Eraser, Save, Trash2 } from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import toast from "react-hot-toast";
import { fetchMySignature, removeMySignature, saveMySignature } from "@/app/actions/portal-actions";
import InfoTip from "@/components/ui/form/InfoTip";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { SIGNATURE_INFO } from "@/lib/adminEmployees/permits";
import { MAX_SIGNATURE_BYTES, SIGNATURE_HEIGHT, SIGNATURE_WIDTH, type IMySignature } from "@/lib/portal/interface";

// Tinta oscura fija a propósito: la firma se imprime en los formatos (fondo blanco), no depende del tema
const INK = "#111827";

const toPng = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

/** Lienzo para dibujar la firma con mouse, dedo o lápiz. PNG de 600 x 200 con fondo transparente. */
function SignaturePad({ onSaved }: { onSaved: (signature: IMySignature) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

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
    setHasInk(true);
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
    setHasInk(false);
  };

  const save = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) return;
    const blob = await toPng(canvas);
    if (!blob) {
      await modalError("No se pudo generar la imagen de la firma.");
      return;
    }
    if (blob.size > MAX_SIGNATURE_BYTES) {
      await modalError("La firma pesa más de 300 KB. Límpiala y dibújala con menos trazos.");
      return;
    }
    const formData = new FormData();
    formData.append("signature", new File([blob], "firma.png", { type: "image/png" }));
    const res = await withLoading(saveMySignature(formData), "Guardando firma...");
    if (!res.success || !res.data) {
      await modalError(res.message);
      return;
    }
    toast.success(res.message);
    clear();
    onSaved(res.data);
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Fondo blanco solo en pantalla (el PNG queda transparente); touch-none evita que el dedo mueva la página */}
      <canvas
        ref={canvasRef}
        width={SIGNATURE_WIDTH}
        height={SIGNATURE_HEIGHT}
        aria-label="Lienzo para dibujar tu firma"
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
          Limpiar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void save()} disabled={!hasInk}>
          <Save className="size-4" aria-hidden="true" />
          Guardar
        </button>
      </div>
    </div>
  );
}

/** Mi firma: la actual (URL de 1 hora) y el lienzo para dibujar una nueva o reemplazarla. */
export default function MySignature({
  signature: initial,
  error,
  timeZone,
}: {
  signature: IMySignature | null;
  error: string | null;
  timeZone: string;
}) {
  const [signature, setSignature] = useState(initial);
  // Si la URL ya caducó (1 hora), se pide otra una sola vez
  const retried = useRef(false);

  const reload = async () => {
    if (retried.current) return;
    retried.current = true;
    const res = await fetchMySignature();
    if (res.success && res.data) setSignature(res.data);
  };

  const remove = async () => {
    const ok = await modalConfirm("Sin firma no podrás pedir ni firmar permisos.", {
      title: "¿Quitar tu firma?",
      confirmText: "Quitar firma",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(removeMySignature(), "Quitando firma...");
    if (!res.success || !res.data) {
      await modalError(res.message);
      return;
    }
    toast.success(res.message);
    setSignature(res.data);
  };

  if (error) return <StateMessage variant="error" message={error} />;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <section>
        <h2 className="mb-2 flex items-center gap-1 font-semibold">
          Firma actual
          <InfoTip text={SIGNATURE_INFO} />
        </h2>
        {signature?.configured && signature.url ? (
          <div className="flex flex-col gap-2">
            {/* Fondo blanco fijo: la firma es tinta oscura y en el tema oscuro no se vería */}
            <div className="rounded-box border-base-300 flex aspect-[3/1] w-full max-w-[600px] items-center justify-center border bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de 1 hora: no pasa por next/image */}
              <img src={signature.url} alt="Tu firma" className="max-h-full max-w-full object-contain" onError={() => void reload()} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {signature.uploadedAt && (
                <span className="text-base-content/60 text-sm">Guardada el {formatDateTimeIn(signature.uploadedAt, timeZone)}</span>
              )}
              <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => void remove()}>
                <Trash2 className="size-4" aria-hidden="true" />
                Quitar firma
              </button>
            </div>
          </div>
        ) : (
          <p className="text-base-content/70 text-sm">Todavía no tienes firma. Dibújala abajo para poder pedir y firmar permisos.</p>
        )}
      </section>

      <section>
        <h2 className="mb-1 font-semibold">{signature?.configured ? "Reemplazar firma" : "Dibujar firma"}</h2>
        <p className="text-base-content/60 mb-2 text-sm">Dibuja tu firma con el mouse o con el dedo y guárdala.</p>
        <SignaturePad
          onSaved={(saved) => {
            retried.current = false;
            setSignature(saved);
          }}
        />
      </section>
    </div>
  );
}
