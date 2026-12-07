"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useTransition, type ComponentProps, type ReactNode } from "react";

// Navegación con estado de carga compartido, para mostrar skeletons mientras llega la página nueva.
// Next mantiene la página anterior durante una navegación (no muestra el fallback de Suspense), así que
// las navegaciones de un área (buscar, filtrar, ordenar, paginar, ‹ › de la ficha) se hacen con
// navigate() de este contexto y <PendingSwap> cambia el contenido por su skeleton mientras tanto.
//
//   <PendingNavigationRoot>
//     <Toolbar />                                      usa usePendingNavigation().navigate
//     <PendingSwap skeleton={<TableSkeleton />}>...</PendingSwap>
//   </PendingNavigationRoot>

type PendingNavigation = {
  pending: boolean;
  navigate: (href: string, options?: { replace?: boolean }) => void;
};

const PendingNavigationContext = createContext<PendingNavigation | null>(null);

function useNavigationState(): PendingNavigation {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return {
    pending,
    // replace: no deja una entrada en el historial (ej. cada búsqueda del buscador)
    navigate: (href, options) =>
      startTransition(() => (options?.replace ? router.replace(href, { scroll: false }) : router.push(href, { scroll: false }))),
  };
}

export function PendingNavigationRoot({ children }: { children: ReactNode }) {
  const value = useNavigationState();
  return <PendingNavigationContext.Provider value={value}>{children}</PendingNavigationContext.Provider>;
}

/** navigate y pending del área; fuera de un PendingNavigationRoot funciona igual con su propio estado. */
export function usePendingNavigation(): PendingNavigation {
  const own = useNavigationState();
  return useContext(PendingNavigationContext) ?? own;
}

/** Muestra el skeleton mientras el área navega. */
export function PendingSwap({ skeleton, children }: { skeleton: ReactNode; children: ReactNode }) {
  const { pending } = usePendingNavigation();
  return pending ? (
    <div role="status" aria-label="Cargando" aria-busy="true">
      {skeleton}
    </div>
  ) : (
    children
  );
}

/** <Link> que navega dentro del área (con skeleton). Ctrl/Cmd+clic y clic medio siguen abriendo otra pestaña. */
export function PendingLink({ href, onClick, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const { navigate } = usePendingNavigation();
  return (
    <Link
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(href);
      }}
    />
  );
}
