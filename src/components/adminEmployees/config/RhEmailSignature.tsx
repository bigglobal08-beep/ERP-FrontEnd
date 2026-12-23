"use client";

import { ImagePlus, Trash2, TriangleAlert } from "lucide-react";
import { useId, useRef, useState, type ChangeEvent } from "react";
import {
  fetchRhEmailSettings,
  removeRhSignatureImage,
  resizeRhSignatureImage,
  uploadRhSignatureImage,
} from "@/app/actions/rh-emails-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormGroup from "@/components/ui/form/FormGroup";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import {
  MAX_SIGNATURE_IMAGE_BYTES,
  MAX_SIGNATURE_IMAGES,
  MAX_SIGNATURE_TEXT,
  SIGNATURE_IMAGE_TYPES,
  SIGNATURE_IMAGE_WIDTH,
  type IRhSignatureImage,
} from "@/lib/adminEmployees/rhEmails";
import type { ActionResponse } from "@/lib/definitions";
import type { RhEmailsSchemaInput } from "@/schemas/rh-emails.schema";

const { min: MIN_WIDTH, max: MAX_WIDTH } = SIGNATURE_IMAGE_WIDTH;

/** Una imagen: su ancho es un borrador propio (no del formulario de la pestaña) con su botón para guardarlo. */
function SignatureImage({
  image,
  position,
  editable,
  onDone,
  onExpired,
}: {
  image: IRhSignatureImage;
  position: number;
  editable: boolean;
  onDone: (res: ActionResponse<IRhSignatureImage[]>) => Promise<void>;
  onExpired: () => void;
}) {
  const [draft, setDraft] = useState(String(image.width));
  const [error, setError] = useState("");
  const retried = useRef(false);
  const width = Number(draft);
  const changed = draft !== String(image.width);
  const errorId = useId();

  const resize = async () => {
    if (!changed) return;
    if (!draft || width < MIN_WIDTH || width > MAX_WIDTH) return setError(`El ancho va de ${MIN_WIDTH} a ${MAX_WIDTH} pixeles`);
    setError("");
    if (!(await modalConfirm("¿Seguro que quieres guardar el ancho de la imagen?"))) return;
    await onDone(await withLoading(resizeRhSignatureImage(image.id, width), "Guardando ancho..."));
  };

  const remove = async () => {
    const confirmed = await modalConfirm("La imagen deja de salir en los correos de RH.", {
      title: "¿Quitar la imagen?",
      danger: true,
      confirmText: "Quitar",
    });
    if (!confirmed) return;
    await onDone(await withLoading(removeRhSignatureImage(image.id), "Quitando imagen..."));
  };

  return (
    <li className="border-base-300 rounded-box flex flex-wrap items-center gap-4 border p-3">
      <div className="border-base-300 bg-base-200 flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded border border-dashed">
        {image.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmada que caduca; next/image no aporta aquí
          <img
            src={image.url}
            alt={`Imagen ${position} de la firma`}
            className="size-full object-contain"
            onError={() => {
              // La URL dura 1 hora: se vuelve a pedir una sola vez
              if (retried.current) return;
              retried.current = true;
              onExpired();
            }}
          />
        ) : (
          <span className="text-base-content/50 px-2 text-center text-xs">Sin vista</span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Ancho (pixeles)
          <input
            className={`input input-sm w-24 ${error ? "input-error" : ""}`}
            inputMode="numeric"
            maxLength={3}
            autoComplete="off"
            disabled={!editable}
            value={draft}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              setDraft(event.target.value.replace(/\D/g, ""));
              setError("");
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              // Enter guarda el ancho, no el formulario de la pestaña
              event.preventDefault();
              void resize();
            }}
          />
        </label>
        <ConditionalRender cond={!!error}>
          <p id={errorId} role="alert" className="text-error text-xs">{error}</p>
        </ConditionalRender>
        <ConditionalRender cond={width > image.pixelWidth}>
          <p className="text-warning flex items-center gap-1 text-xs">
            <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
            Puede verse borrosa: la imagen mide {image.pixelWidth} pixeles de ancho.
          </p>
        </ConditionalRender>
      </div>
      <ConditionalRender cond={editable}>
        <div className="flex flex-wrap gap-2">
          <ConditionalRender cond={changed}>
            <button type="button" className="btn btn-sm" onClick={resize}>
              Guardar ancho
            </button>
          </ConditionalRender>
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={remove}>
            <Trash2 className="size-4" aria-hidden="true" />
            Quitar
          </button>
        </div>
      </ConditionalRender>
    </li>
  );
}

/** Imágenes de la firma: se guardan al momento. Se usan en la pestaña y en el editor de cada plantilla. */
export function RhSignatureImages({
  images,
  editable,
  onChanged,
}: {
  images: IRhSignatureImage[];
  editable: boolean;
  onChanged: (images: IRhSignatureImage[]) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const full = images.length >= MAX_SIGNATURE_IMAGES;

  const reload = async () => {
    const res = await fetchRhEmailSettings();
    if (res.success && res.data) onChanged(res.data.signatureImages ?? []);
  };

  const done = async (res: ActionResponse<IRhSignatureImage[]>) => {
    if (!res.success || !res.data) {
      // 404 o 409: alguien más cambió las imágenes; se muestra lo que hay ahora
      if (res.status === 404 || res.status === 409) await reload();
      await modalError(res.message);
      return;
    }
    onChanged(res.data);
    await modalSuccess(res.message);
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!SIGNATURE_IMAGE_TYPES.includes(file.type)) return modalError("La imagen debe ser PNG o JPG.");
    if (file.size > MAX_SIGNATURE_IMAGE_BYTES) return modalError("La imagen pesa más de 2 MB.");
    const formData = new FormData();
    formData.set("image", file);
    await done(await withLoading(uploadRhSignatureImage(formData), "Subiendo imagen..."));
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Imágenes</span>
      {images.length ? (
        <ul className="flex flex-col gap-2">
          {images.map((image, index) => (
            // Con otro ancho guardado, el borrador se vuelve a montar con él
            <SignatureImage
              key={`${image.id}-${image.width}`}
              image={image}
              position={index + 1}
              editable={editable}
              onDone={done}
              onExpired={() => void reload()}
            />
          ))}
        </ul>
      ) : (
        <p className="text-base-content/60 text-sm">La firma no tiene imágenes.</p>
      )}
      <ConditionalRender cond={editable}>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileInput} type="file" accept={SIGNATURE_IMAGE_TYPES.join(",")} className="hidden" onChange={onFile} />
          <button type="button" className="btn btn-outline btn-sm" disabled={full} onClick={() => fileInput.current?.click()}>
            <ImagePlus className="size-4" aria-hidden="true" />
            Agregar imagen
          </button>
          <span className="text-base-content/60 text-xs">PNG o JPG de hasta 2 MB. Se guardan al subirlas.</span>
        </div>
      </ConditionalRender>
    </div>
  );
}

/**
 * Firma de los correos de RH: una sola para todas las plantillas. El texto es del formulario de la pestaña; las
 * imágenes se guardan al momento y no lo marcan como modificado.
 */
export default function RhEmailSignature(props: {
  images: IRhSignatureImage[];
  editable: boolean;
  onChanged: (images: IRhSignatureImage[]) => void;
}) {
  return (
    <FormGroup title="Firma" description="Sale al final de todos los correos de RH.">
      <FieldTextarea<RhEmailsSchemaInput> name="signatureText" label="Texto de la firma" rows={5} maxLength={MAX_SIGNATURE_TEXT} />
      <div className="mt-2">
        <RhSignatureImages {...props} />
      </div>
    </FormGroup>
  );
}
