"use client";

import type { ReactNode } from "react";
import { useFormEditing } from "./formEditing";

/**
 * Envuelve los campos de un FormLayout con readMode: los deshabilita mientras no se esté editando.
 * Las pestañas y botones que no son del formulario van FUERA, para que sigan funcionando en solo lectura.
 * footer: contenido que va con el cuerpo (y su scroll en una ficha fullHeight) pero no se deshabilita, ej. el botón
 * "Restablecer contraseña", que funciona en solo lectura.
 */
export default function FormFields({
  children,
  disabled = false,
  className = "min-w-0",
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
  // Deshabilita aunque se esté editando (ej. sin permiso)
  disabled?: boolean;
  className?: string;
}) {
  const { editing, fullHeight } = useFormEditing();
  // En una ficha de página completa, el cuerpo es lo único que hace scroll (pestañas y botones quedan fijos)
  const scroll = "md:min-h-0 md:flex-1 md:overflow-y-auto md:pr-1";
  const fields = (extra = "") => (
    <fieldset disabled={disabled || !editing} className={`${className}${extra}`}>
      {children}
    </fieldset>
  );
  if (!footer) return fields(fullHeight ? ` ${scroll}` : "");
  return fullHeight ? (
    <div className={`min-w-0 ${scroll}`}>
      {fields()}
      {footer}
    </div>
  ) : (
    <>
      {fields()}
      {footer}
    </>
  );
}
