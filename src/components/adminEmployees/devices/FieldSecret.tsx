"use client";

import { useFormContext, useWatch, type FieldPath, type FieldValues } from "react-hook-form";
import FieldText from "@/components/ui/form/FieldText";
import type { SecretMode } from "@/schemas/device.schema";

/**
 * Contraseña que el back guarda cifrada y nunca regresa. Sin una guardada: campo tipo password. Con una guardada:
 * "••••••• (guardada)" con Cambiar (abre el campo) y Quitar (se manda null). Si no se toca, no se manda.
 */
export default function FieldSecret<TFieldValues extends FieldValues>({
  name,
  modeName,
  label,
  saved,
  maxLength,
  info,
}: {
  name: FieldPath<TFieldValues>;
  modeName: FieldPath<TFieldValues>;
  label: string;
  saved: boolean;
  maxLength: number;
  info?: string;
}) {
  const { control, setValue, clearErrors } = useFormContext<TFieldValues>();
  const mode = (useWatch({ control, name: modeName }) ?? "keep") as SecretMode;
  const setMode = (next: SecretMode) => {
    setValue(modeName, next as never, { shouldDirty: true });
    setValue(name, "" as never, { shouldDirty: true });
    clearErrors(name);
  };

  if (!saved || mode === "set") {
    return (
      <div className="flex min-w-0 flex-col">
        <FieldText<TFieldValues>
          name={name}
          label={label}
          type="password"
          autoComplete="new-password"
          maxLength={maxLength}
          info={info}
          placeholder={saved ? "Contraseña nueva" : undefined}
        />
        {saved && (
          <button type="button" className="btn btn-ghost btn-xs self-start" onClick={() => setMode("keep")}>
            Cancelar el cambio
          </button>
        )}
      </div>
    );
  }

  return (
    <fieldset className="fieldset min-w-0">
      <legend className="fieldset-legend">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {mode === "remove" ? (
          <span className="text-warning text-sm">Se quitará al guardar</span>
        ) : (
          <span className="text-base-content/70 text-sm">••••••• (guardada)</span>
        )}
        {mode === "remove" ? (
          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setMode("keep")}>
            Deshacer
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => setMode("set")}>
              Cambiar
            </button>
            <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => setMode("remove")}>
              Quitar
            </button>
          </>
        )}
      </div>
    </fieldset>
  );
}
