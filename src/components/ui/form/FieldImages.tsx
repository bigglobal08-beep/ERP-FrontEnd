"use client";

import { ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useController,
  type FieldPath,
  type FieldValues,
  type RegisterOptions,
} from "react-hook-form";
import FieldWrapper, { type FieldDirection } from "./FieldWrapper";
import { useFormEditing } from "./formEditing";

// Imagen que ya existe en el servidor (id para quitarla u ordenarla, url para verla) o File nuevo por subir
export type GalleryItem = File | { id: string; url: string | null };

type FieldImagesProps<TFieldValues extends FieldValues> = {
  name: FieldPath<TFieldValues>;
  label?: string;
  direction?: FieldDirection;
  hint?: string;
  // Explicación del campo: ícono de ayuda junto al label
  info?: string;
  max?: number;
  accept?: string;
  // Etiqueta de la primera imagen (null para no mostrarla)
  firstLabel?: string | null;
  rules?: RegisterOptions<TFieldValues>;
};

const itemKey = (item: GalleryItem, index: number) =>
  item instanceof File ? `nuevo-${index}-${item.name}-${item.size}-${item.lastModified}` : item.id;

/**
 * Galería de imágenes (GalleryItem[]): agregar varias (clic o arrastrar), quitar y mover; la primera es la principal.
 * Los File nuevos solo se muestran: el formulario los sube al guardar. En solo lectura (FormLayout readMode)
 * no se puede cambiar.
 */
export default function FieldImages<TFieldValues extends FieldValues = FieldValues>({
  name,
  label,
  direction,
  hint,
  info,
  max = 5,
  accept = "image/png,image/jpeg,image/webp",
  firstLabel = "Principal",
  rules,
}: FieldImagesProps<TFieldValues>) {
  const { editing } = useFormEditing();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const {
    field: { value, onChange, onBlur, ref },
    fieldState: { error },
  } = useController<TFieldValues>({ name, rules });
  const items: GalleryItem[] = useMemo(() => (Array.isArray(value) ? value : []), [value]);

  // Vista previa: blob temporal para cada File, la URL tal cual para las que ya existen
  const previews = useMemo(
    () => items.map((item) => (item instanceof File ? URL.createObjectURL(item) : item.url)),
    [items],
  );
  useEffect(
    () => () =>
      previews.forEach((url, index) => {
        if (url && items[index] instanceof File) URL.revokeObjectURL(url);
      }),
    [previews, items],
  );

  const add = (files: FileList | File[] | null | undefined) => {
    const picked = Array.from(files ?? []).slice(0, Math.max(max - items.length, 0));
    if (picked.length) onChange([...items, ...picked]);
    onBlur();
  };

  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  const move = (index: number, step: -1 | 1) => {
    const target = index + step;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const canAdd = editing && items.length < max;

  return (
    <FieldWrapper name={name}
      label={label}
      hint={hint ?? `Hasta ${max} imágenes. ${firstLabel ? `La primera es la ${firstLabel.toLowerCase()}; muévelas con las flechas.` : ""}`}
      info={info}
      error={error?.message}
      direction={direction}
    >
      <div className="flex flex-wrap gap-3">
        {items.map((item, index) => (
          <div key={itemKey(item, index)} className="group relative size-28">
            <div className="bg-base-200 border-base-300 rounded-box size-full overflow-hidden border">
              {previews[index] ? (
                // eslint-disable-next-line @next/next/no-img-element -- blobs locales y URLs firmadas que caducan
                <img src={previews[index]!} alt={`Imagen ${index + 1}`} className="size-full object-cover" />
              ) : (
                <span className="text-base-content/50 flex size-full items-center justify-center text-xs">Sin vista previa</span>
              )}
            </div>

            {index === 0 && firstLabel && (
              <span className="badge badge-neutral badge-xs absolute bottom-1 left-1">{firstLabel}</span>
            )}

            {editing && (
              <>
                <button
                  type="button"
                  aria-label={`Quitar imagen ${index + 1}`}
                  onClick={() => remove(index)}
                  className="btn btn-circle btn-xs btn-error absolute -top-2 -right-2 shadow"
                >
                  <X className="size-3" />
                </button>
                <div className="absolute right-1 bottom-1 flex gap-1">
                  {index > 0 && (
                    <button
                      type="button"
                      aria-label={`Mover imagen ${index + 1} a la izquierda`}
                      onClick={() => move(index, -1)}
                      className="btn btn-circle btn-xs shadow"
                    >
                      <ChevronLeft className="size-3" />
                    </button>
                  )}
                  {index < items.length - 1 && (
                    <button
                      type="button"
                      aria-label={`Mover imagen ${index + 1} a la derecha`}
                      onClick={() => move(index, 1)}
                      className="btn btn-circle btn-xs shadow"
                    >
                      <ChevronRight className="size-3" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ))}

        {canAdd && (
          <button
            ref={ref}
            type="button"
            aria-label="Agregar imágenes"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              add(event.dataTransfer.files);
            }}
            className={`rounded-box flex size-28 cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed text-xs transition-colors ${
              error ? "border-error" : dragging ? "border-primary bg-primary/10" : "border-base-300 hover:border-primary"
            }`}
          >
            <ImagePlus className="text-base-content/50 size-7" />
            <span className="text-base-content/60">
              Agregar ({items.length}/{max})
            </span>
          </button>
        )}

        {!editing && !items.length && <span className="text-base-content/50 text-sm">Sin imágenes</span>}

        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple
          hidden
          onChange={(event) => {
            add(event.target.files);
            // Permite volver a elegir los mismos archivos después de quitarlos
            event.target.value = "";
          }}
        />
      </div>
    </FieldWrapper>
  );
}
