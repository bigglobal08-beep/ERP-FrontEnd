"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Si la página nueva no llega en este tiempo (error, navegación cancelada), la barra se quita sola
const MAX_MS = 15000;

/**
 * Barra de carga arriba al cambiar de pantalla o módulo. Next deja la vista anterior mientras llega la nueva y el
 * proyecto no usa loading.tsx (los buscadores, filtros y ‹ › ya cambian su área por skeletons), así que sin esto no
 * se notaba la espera. Se enciende al hacer clic en un enlace a otra ruta y se apaga cuando cambia la ruta.
 *
 * Escucha en document en fase de burbuja: si el guardián de cambios sin guardar detiene el clic (fase de captura),
 * la barra no se enciende. Las navegaciones con router.push() desde código no la muestran.
 */
export default function NavigationProgress() {
  const pathname = usePathname();
  // Ruta en la que se hizo el clic: mientras siga siendo la actual, se está cargando la siguiente
  const [from, setFrom] = useState<{ path: string; id: number } | null>(null);
  const loading = from !== null && from.path === pathname;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      const anchor = (e.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (
        (anchor.target && anchor.target !== "_self") ||
        anchor.hasAttribute("download")
      )
        return;
      const url = new URL(anchor.href, window.location.href);
      // Otra pestaña o sitio, o la misma pantalla con otros filtros (esas tienen su propio skeleton)
      if (
        url.origin !== window.location.origin ||
        url.pathname === window.location.pathname
      )
        return;

      const id = Date.now();
      setFrom({ path: pathname, id });
      window.setTimeout(
        () => setFrom((current) => (current?.id === id ? null : current)),
        MAX_MS,
      );
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [pathname]);

  if (!loading) return null;
  return (
    <div
      className="nav-progress"
      role="progressbar"
      aria-label="Cargando la página"
    >
      <span />
    </div>
  );
}
