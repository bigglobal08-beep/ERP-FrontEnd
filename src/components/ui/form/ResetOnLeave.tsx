"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";

/**
 * Formularios de alta: al salir de la página quedan como nuevos (campos, pestaña, partidas y archivos).
 * Next no desmonta las páginas visitadas, solo las oculta (Cache Components), así que sin esto al volver a "Nuevo"
 * seguiría la captura anterior.
 */
export default function ResetOnLeave({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(0);
  // La limpieza corre cuando Next oculta la página; la key nueva vuelve a montar el formulario vacío
  useEffect(() => () => setVisit((current) => current + 1), []);
  return <Fragment key={visit}>{children}</Fragment>;
}
