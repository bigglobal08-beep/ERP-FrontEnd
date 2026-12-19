"use client";

import { useEffect } from "react";

/**
 * Bloqueo del cambio de sucursal (selector de la barra superior) mientras se captura un documento que depende de
 * ella: cotizaciones, órdenes de compra, movimientos de inventario, facturas, pagos... Un documento a medias se
 * arma con los almacenes, series y opciones de la sucursal actual; cambiarla a mitad lo mezclaría con otra.
 * Cuenta cuántos formularios lo piden (puede haber más de uno montado) y avisa al selector.
 */
let locks = 0;
const listeners = new Set<() => void>();

function change(delta: number) {
  locks = Math.max(0, locks + delta);
  listeners.forEach((listener) => listener());
}

export function subscribeBranchLock(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const isBranchLocked = () => locks > 0;

/** Mientras `active` sea true (ej. el formulario se está editando), no se puede cambiar de sucursal. */
export default function useBranchLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    change(1);
    return () => change(-1);
  }, [active]);
}
