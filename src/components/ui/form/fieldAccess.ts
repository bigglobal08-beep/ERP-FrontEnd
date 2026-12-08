"use client";

import { createContext, useContext } from "react";
import type { FieldRestriction } from "@/lib/tenantAuth/interface";

/**
 * Campos restringidos del formulario para el usuario de la sesión (permisos por módulo): hidden no se pinta y
 * readonly queda bloqueado aunque se esté editando. La clave es el primer nivel del name ("address" cubre
 * "address.street"). FormLayout lo provee con su prop fieldAccess; el back aplica lo mismo.
 */
export type FieldAccess = Record<string, FieldRestriction>;

export const FieldAccessContext = createContext<FieldAccess>({});

export function useFieldRestriction(name?: string): FieldRestriction | undefined {
  const access = useContext(FieldAccessContext);
  if (!name) return undefined;
  return access[name.split(".")[0]];
}
