"use client";

import { Eye } from "lucide-react";
import { useEffect, useState } from "react";
import { saveDocumentFormat } from "@/app/actions/documentFormats-actions";
import IconLabel from "@/components/ui/IconLabel";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { FORMAT_PREVIEW_PATH, type IDocumentFormat, type IDocumentFormats } from "@/lib/documentFormats/interface";

/** Columnas, condiciones y pie de un documento. */
export default function FormatForm({
  format,
  options,
  limits,
  onSaved,
  onDirty,
}: {
  format: IDocumentFormat;
  options: IDocumentFormats["options"];
  limits: IDocumentFormats["limits"];
  onSaved: (settings: IDocumentFormats) => void;
  onDirty: (dirty: boolean) => void;
}) {
  const [value, setValue] = useState({ options: format.options, terms: format.terms, footer: format.footer });
  const [error, setError] = useState("");
  const dirty = value.terms.trim() !== format.terms || value.footer.trim() !== format.footer || options.some(({ key }) => value.options[key] !== format.options[key]);

  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    // Aviso del navegador al cerrar o recargar con cambios
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onDirty solo avisa al menú
  }, [dirty]);

  const save = async () => {
    setError("");
    const res = await withLoading(saveDocumentFormat(format.type, { ...value, terms: value.terms.trim(), footer: value.footer.trim() }), "Guardando formato...");
    if (!res.success || !res.data) return setError(res.fieldErrors?.[0]?.message ?? res.message);
    onSaved(res.data);
    await modalSuccess(res.message);
  };

  const preview = async () => {
    if (dirty && !(await modalConfirm("La vista previa muestra lo guardado.", { title: "Hay cambios sin guardar", confirmText: "Ver vista previa" }))) return;
    window.open(`${FORMAT_PREVIEW_PATH}?type=${format.type}`, "_blank", "noopener");
  };

  return (
    <div className="card card-border bg-base-100">
      <div className="card-body gap-4 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{format.label}</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={preview}>
            <Eye className="size-4" aria-hidden="true" />
            Vista previa
          </button>
        </div>
        <fieldset>
          <legend className="mb-2 font-medium">Mostrar en el documento</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map(({ key, label }) => (
              <label key={key} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={!!value.options[key]}
                  onChange={(event) => setValue({ ...value, options: { ...value.options, [key]: event.target.checked } })}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1">
          <span className="font-medium"><IconLabel>Condiciones</IconLabel></span>
          <textarea
            className="textarea w-full"
            rows={6}
            maxLength={limits.terms}
            placeholder="Ej. forma de pago, garantía, tiempos de entrega, datos bancarios"
            value={value.terms}
            onChange={(event) => setValue({ ...value, terms: event.target.value })}
          />
          <span className="text-base-content/60 text-xs">Van después de los totales y las notas. Vacío: no salen.</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium"><IconLabel>Pie de página</IconLabel></span>
          <input className="input input-sm w-full" maxLength={limits.footer} value={value.footer} onChange={(event) => setValue({ ...value, footer: event.target.value })} />
        </label>
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <button type="button" className="btn btn-primary btn-sm min-w-28" disabled={!dirty} onClick={save}>
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
