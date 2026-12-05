"use client";

import type { ReactNode } from "react";
import { useFormEditing } from "./formEditing";

/**
 * Envuelve los campos de un FormLayout con readMode: los deshabilita mientras no se esté editando.
 * Las pestañas y botones que no son del formulario van FUERA, para que sigan funcionando en solo lectura.
 */
export default function FormFields({
  children,
  disabled = false,
  className = "min-w-0",
}: {
  children: ReactNode;
  // Deshabilita aunque se esté editando (ej. sin permiso)
  disabled?: boolean;
  className?: string;
}) {
  const { editing } = useFormEditing();
  return (
    <fieldset disabled={disabled || !editing} className={className}>
      {children}
    </fieldset>
  );
}
