"use client";

import { ArrowLeft, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { fetchMySignature, removeMySignature, saveMySignature } from "@/app/actions/portal-actions";
import InfoTip from "@/components/ui/form/InfoTip";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { PendingLink } from "@/components/ui/navigation/PendingNavigation";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { SIGNATURE_INFO } from "@/lib/adminEmployees/permits";
import { MAX_SIGNATURE_BYTES, type IMySignature } from "@/lib/portal/interface";
import SignatureCanvas, { type SignatureCanvasHandle } from "./SignatureCanvas";

/** Dibujar y guardar la firma (el lienzo es el mismo de "Firmar aquí" en las actas). */
function SignaturePad({ onSaved }: { onSaved: (signature: IMySignature) => void }) {
  const canvasRef = useRef<SignatureCanvasHandle>(null);

  const save = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await canvas.toBlob();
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
    canvas.clear();
    onSaved(res.data);
  };

  return (
    <SignatureCanvas
      ref={canvasRef}
      actions={(hasInk) => (
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void save()} disabled={!hasInk}>
          <Save className="size-4" aria-hidden="true" />
          Guardar
        </button>
      )}
    />
  );
}

/** Mi firma: la actual (URL de 1 hora) y el lienzo para dibujar una nueva o reemplazarla. */
export default function MySignature({
  signature: initial,
  error,
  timeZone,
  backHref = null,
}: {
  signature: IMySignature | null;
  error: string | null;
  timeZone: string;
  // Llegó desde un acta, penalización o constancia que pedía la firma: al guardarla regresa ahí
  backHref?: string | null;
}) {
  const router = useRouter();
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
      {backHref && (
        <PendingLink href={backHref} className="btn btn-ghost btn-sm self-start">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {backHref.includes("/penalties/")
            ? "Regresar a la penalización"
            : backHref.includes("/certificates/")
              ? "Regresar a la constancia"
              : backHref.includes("ref=deviceWaiver")
                ? "Regresar a las responsivas"
                : "Regresar al acta"}
        </PendingLink>
      )}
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
            if (backHref) router.push(backHref);
          }}
        />
      </section>
    </div>
  );
}
