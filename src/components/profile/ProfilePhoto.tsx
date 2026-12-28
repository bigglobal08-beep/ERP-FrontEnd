"use client";

import { Camera, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import toast from "react-hot-toast";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import PersonAvatar from "@/components/ui/PersonAvatar";
import type { RemovePhotoAction, SavePhotoAction } from "@/lib/profilePhoto";

const SIDE = 512;
const QUALITY = 0.85;

/** Recorte cuadrado al centro, 512 × 512, en JPG. Lanza error si el navegador no puede leer el archivo. */
async function preparePhoto(file: File): Promise<Blob> {
  // from-image: respeta la orientación de las fotos de celular
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = SIDE;
    canvas.height = SIDE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Sin canvas");
    // El JPG no tiene transparencia: sin fondo saldría negro
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, SIDE, SIDE);
    context.imageSmoothingQuality = "high";
    const side = Math.min(bitmap.width, bitmap.height);
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob) throw new Error("Sin imagen");
    return blob;
  } finally {
    bitmap.close();
  }
}

/** Foto de "Mi perfil": la misma pieza para usuario, empleado y administrador; cada página pasa sus acciones. */
export default function ProfilePhoto({
  name,
  photoUrl,
  saveAction,
  removeAction,
}: {
  name: string;
  photoUrl?: string | null;
  saveAction: SavePhotoAction;
  removeAction: RemovePhotoAction;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  // Elegida y recortada, sin subir todavía
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);
  // Lo que respondió el back, mientras router.refresh() trae la página con la foto nueva
  const [saved, setSaved] = useState<{ before: string | null; url: string | null } | null>(null);
  const before = photoUrl ?? null;
  const current = saved && saved.before === before ? saved.url : before;

  useEffect(() => {
    if (!preview) return;
    return () => {
      URL.revokeObjectURL(preview.url);
      // Al salir de la página Next conserva el estado: sin esto regresaría con una vista previa ya liberada
      setPreview((value) => (value === preview ? null : value));
    };
  }, [preview]);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Para poder elegir otra vez el mismo archivo
    event.target.value = "";
    if (!file) return;
    let blob: Blob;
    try {
      blob = await preparePhoto(file);
    } catch {
      await modalError("No se pudo leer la imagen. Prueba con una foto JPG o PNG.");
      return;
    }
    setPreview({ blob, url: URL.createObjectURL(blob) });
  };

  const save = async () => {
    if (!preview) return;
    const formData = new FormData();
    formData.append("photo", new File([preview.blob], "foto.jpg", { type: "image/jpeg" }));
    const res = await withLoading(saveAction(formData), "Guardando foto...");
    if (!res.success || !res.data) {
      await modalError(res.message);
      return;
    }
    toast.success(res.message);
    setSaved({ before, url: res.data.photoUrl });
    setPreview(null);
    router.refresh();
  };

  const remove = async () => {
    const ok = await modalConfirm("Se verá la inicial de tu nombre en su lugar.", {
      title: "¿Quitar tu foto?",
      confirmText: "Quitar foto",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(removeAction(), "Quitando foto...");
    if (!res.success) {
      await modalError(res.message);
      // 404: ya no tenía (la quitó en otro lado); se vuelve a pedir la página
      if (res.status === 404) router.refresh();
      return;
    }
    toast.success(res.message);
    setSaved({ before, url: null });
    router.refresh();
  };

  return (
    <section aria-label="Foto de perfil" className="mb-6 flex flex-wrap items-center gap-4">
      <PersonAvatar name={name} photoUrl={preview?.url ?? current} size="lg" />
      <div className="flex min-w-0 flex-col gap-2">
        {/* Sin capture: en el celular se puede elegir de la galería o tomar la foto */}
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          aria-label="Elegir foto de perfil"
          onChange={(event) => void choose(event)}
        />
        <div className="flex flex-wrap gap-2">
          {preview ? (
            <>
              <button type="button" className="btn btn-neutral btn-sm" onClick={() => void save()}>
                <Save className="size-4" aria-hidden="true" />
                Guardar
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreview(null)}>
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-sm" onClick={() => inputRef.current?.click()}>
                <Camera className="size-4" aria-hidden="true" />
                {current ? "Cambiar foto" : "Subir foto"}
              </button>
              {current && (
                <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => void remove()}>
                  <Trash2 className="size-4" aria-hidden="true" />
                  Quitar foto
                </button>
              )}
            </>
          )}
        </div>
        <p className="text-base-content/60 text-sm">
          {preview ? "Así se verá tu foto. Guárdala para usarla." : "PNG, JPG o WebP. Se recorta al centro."}
        </p>
      </div>
    </section>
  );
}
