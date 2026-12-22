"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import LoadingDots from "../LoadingDots";

// Si la página nueva no llega en este tiempo (error, navegación cancelada), la barra se quita sola
const MAX_MS = 15000;

/** "Cargando Facturas…": el texto del enlace (la opción del menú), sin saltos ni textos largos. */
function labelOf(anchor: HTMLAnchorElement): string {
  const text = (anchor.getAttribute("aria-label") || anchor.textContent || "").replace(/\s+/g, " ").trim();
  if (!text || text.length > 40) return "Cargando…";
  // "Órdenes de compra" → "órdenes de compra"; un folio o una sigla (MTZ/OC-00010) se quedan igual
  const lower = /^\p{Lu}\p{Ll}/u.test(text) ? `${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;
  return `Cargando ${lower}…`;
}

/**
 * Carga al cambiar de pantalla o módulo: los mismos tres puntos de las pantallas (LoadingPage), al centro y sobre el
 * contenido atenuado. Next deja la vista anterior mientras llega la nueva y el
 * proyecto no usa loading.tsx (los buscadores, filtros y ‹ › ya cambian su área por skeletons), así que sin esto no
 * se notaba la espera. Se enciende al hacer clic en un enlace a otra ruta y se apaga cuando cambia la ruta.
 *
 * Escucha en document en fase de burbuja: si el guardián de cambios sin guardar detiene el clic (fase de captura),
 * la barra no se enciende. Las navegaciones con router.push() desde código no la muestran.
 */
export default function NavigationProgress() {
  const pathname = usePathname();
  // Ruta en la que se hizo el clic: mientras siga siendo la actual, se está cargando la siguiente
  const [from, setFrom] = useState<{ path: string; id: number; label: string } | null>(null);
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
      setFrom({ path: pathname, id, label: labelOf(anchor) });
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
    <div className="nav-loading" role="status" aria-live="polite">
      <div className="loading-card">
        <p className="font-semibold">{from.label}</p>
        <LoadingDots />
      </div>
    </div>
  );
}
