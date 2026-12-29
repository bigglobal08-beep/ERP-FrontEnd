"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { failMyVisit, findMyVisit, finishMyVisit, removeVisitPhoto, uploadVisitPhoto, uploadVisitSignature } from "@/app/actions/my-visits-actions";
import SignatureCanvas, { type SignatureCanvasHandle } from "@/components/portal/SignatureCanvas";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { IVisit, IVisitPhoto } from "@/lib/logistics/interface";
import { currentPoint, shrinkPhoto } from "@/lib/logistics/photo";

export type EvidenceRules = { photoRequired: boolean; signatureRequired: boolean };

/**
 * El chofer cierra su visita: fotos, firma y quién recibió, o por qué no se pudo. Las fotos se suben al tomarlas: si se va
 * la señal, al volver a abrir siguen ahí.
 */
export default function CloseVisitDialog({
  visit,
  mode,
  rules,
  onDone,
  onClose,
}: {
  visit: IVisit;
  mode: "finish" | "fail";
  rules: EvidenceRules;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  const pickup = visit.channel === "pickup";
  const failing = mode === "fail";
  const [photos, setPhotos] = useState<IVisitPhoto[]>([]);
  const [name, setName] = useState(visit.destination.contact ?? "");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const signature = useRef<SignatureCanvasHandle>(null);
  const input = useRef<HTMLInputElement>(null);
  const shipment = visit.source?.kind === "shipment";

  // Fotos que ya se habían subido en esta salida
  const since = visit.onRouteAt ?? "";
  useEffect(() => {
    let alive = true;
    void findMyVisit(visit.id).then((res) => alive && res.data && setPhotos(res.data.photos.filter((photo) => photo.at >= since)));
    return () => {
      alive = false;
    };
  }, [visit.id, since]);

  /** Una sola cosa a la vez; sin señal la acción falla y se dice, sin perder lo capturado. */
  const run = async (label: string, task: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(label);
    setError("");
    try {
      const message = await task();
      if (message) setError(message);
    } catch {
      setError("No hay conexión. Revisa la señal e intenta de nuevo.");
    } finally {
      setBusy(null);
    }
  };

  const takePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void run("Subiendo foto...", async () => {
      let photo: File;
      try {
        photo = await shrinkPhoto(file);
      } catch {
        return "No se pudo leer la foto. Toma otra.";
      }
      const formData = new FormData();
      formData.append("photo", photo);
      const res = await uploadVisitPhoto(visit.id, formData);
      if (!res.success || !res.data) return res.message;
      setPhotos(res.data.photos.filter((item) => item.at >= since));
      return null;
    });
  };
  const removePhoto = (id: string) =>
    run("Quitando foto...", async () => {
      const res = await removeVisitPhoto(visit.id, id);
      if (!res.success) return res.message;
      setPhotos((current) => current.filter((photo) => photo.id !== id));
      return null;
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run("Guardando...", async () => {
      if (failing) {
        if (text.trim().length < 3) return "Escribe por qué no se pudo.";
        const res = await failMyVisit(visit.id, { reason: text.trim(), location: await currentPoint() });
        if (!res.success) return res.message;
        onDone(res.message);
        return null;
      }
      if (shipment && name.trim().length < 2) return "Escribe quién recibió.";
      if (rules.photoRequired && !photos.length) return "Toma al menos una foto.";
      if (rules.signatureRequired && !hasInk) return "Falta la firma.";
      if (hasInk) {
        const blob = await signature.current?.toBlob();
        if (!blob) return "No se pudo leer la firma. Límpiala y firma otra vez.";
        const formData = new FormData();
        formData.append("signature", new File([blob], "firma.png", { type: "image/png" }));
        const saved = await uploadVisitSignature(visit.id, formData);
        if (!saved.success) return saved.message;
      }
      const res = await finishMyVisit(visit.id, { receivedByName: name.trim(), notes: text.trim(), location: await currentPoint() });
      if (!res.success) return res.message;
      onDone(res.message);
      return null;
    });
  };

  return (
    <FormDialog title={failing ? "No se pudo" : pickup ? "Ya se recogió" : "Entregado"} persistent onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="font-semibold">{visit.destination.name}</p>
        {!failing && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">
              {pickup ? "¿Quién te lo entregó?" : "¿Quién recibió?"}
              {shipment ? " *" : ""}
            </span>
            <input className="input w-full" maxLength={120} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
        )}
        <div className="flex flex-col gap-2 text-sm">
          <span className="font-medium">
            Fotos
            {!failing && rules.photoRequired ? " *" : ""}
          </span>
          <div className="flex flex-wrap gap-2">
            {photos.map((photo, index) => (
              <div key={photo.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada que caduca: no pasa por el optimizador */}
                <img src={photo.url ?? ""} alt={`Foto ${index + 1}`} className="rounded-box border-base-300 size-20 border object-cover" />
                <button
                  type="button"
                  className="btn btn-circle btn-xs btn-error absolute -top-2 -right-2"
                  aria-label={`Quitar foto ${index + 1}`}
                  onClick={() => void removePhoto(photo.id)}
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-outline size-20 flex-col gap-1 text-xs" disabled={!!busy} onClick={() => input.current?.click()}>
              <Camera className="size-5" aria-hidden="true" />
              Tomar
            </button>
          </div>
          {/* capture abre la cámara trasera en el celular; en computadora elige un archivo */}
          <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" aria-label="Tomar foto" onChange={takePhoto} />
        </div>
        {!failing && (
          <div className="flex flex-col gap-1 text-sm">
            <span className="font-medium">
              Firma
              {rules.signatureRequired ? " *" : ""}
            </span>
            <SignatureCanvas ref={signature} label="Lienzo para firmar" onInkChange={setHasInk} />
          </div>
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{failing ? "¿Por qué no se pudo? *" : "Comentarios"}</span>
          <textarea className="textarea w-full" rows={2} maxLength={300} value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        {error && (
          <p role="alert" className="text-error text-sm">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" className="btn flex-1" disabled={!!busy} onClick={onClose}>
            Regresar
          </button>
          <button type="submit" className={`btn flex-1 ${failing ? "btn-error" : "btn-primary"}`} disabled={!!busy}>
            {busy ?? "Guardar"}
          </button>
        </div>
      </form>
    </FormDialog>
  );
}
