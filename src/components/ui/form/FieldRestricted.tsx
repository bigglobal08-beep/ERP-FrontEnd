"use client";

import type { ReactNode } from "react";
import { useFieldRestriction } from "./fieldAccess";

/**
 * Para campos compuestos que no pasan por FieldWrapper (tablas one2many, horario): aplica el permiso del campo
 * completo. hidden no pinta nada; readonly bloquea controles y botones aunque el formulario se esté editando.
 */
export default function FieldRestricted({ name, children }: { name: string; children: ReactNode }) {
  const restriction = useFieldRestriction(name);
  if (restriction === "hidden") return null;
  if (restriction === "readonly") return <fieldset disabled className="min-w-0">{children}</fieldset>;
  return <>{children}</>;
}
