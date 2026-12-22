"use client";

import { BookOpen, CircleHelp, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { IDocArticle, IDocResult } from "@/lib/docs";
import { DOCS_PATH, docHref } from "@/lib/docs/paths";
import type { IDocAccess } from "@/lib/docs/types";
import DocResults, { type IDocHit } from "./DocResults";

type DocsLib = typeof import("@/lib/docs");

/**
 * Ayuda desde cualquier pantalla: el botón "?" de la barra y Ctrl+K (⌘K). Abre los artículos de la pantalla donde
 * está el usuario y un buscador. Los artículos se cargan al abrirlo (no pesan en cada pantalla).
 */
export default function HelpLauncher({ access }: { access: IDocAccess }) {
  const router = useRouter();
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [lib, setLib] = useState<DocsLib | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const show = useCallback(() => {
    setOpen(true);
    setQuery("");
    setActive(0);
    if (!lib) void import("@/lib/docs").then(setLib);
  }, [lib]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        show();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const visible = useMemo<IDocArticle[]>(
    () =>
      lib
        ? lib.DOC_ARTICLES.filter((article) => lib.canSeeDoc(article, access))
        : [],
    [lib, access],
  );
  // La ruta visible (/app/...): el proxy reescribe a /tenant/app/...
  const screenPath = (pathname ?? "/app").replace(/^\/tenant(?=\/app)/, "");
  const hits: IDocHit[] = useMemo(() => {
    if (!lib) return [];
    if (query.trim())
      return lib
        .searchDocs(visible, query, 12)
        .map((result: IDocResult) => ({
          article: result.article,
          match: result.match,
        }));
    return lib
      .docsForScreen(visible, screenPath)
      .slice(0, 6)
      .map((article) => ({ article }));
  }, [lib, visible, query, screenPath]);

  const go = (hit: IDocHit | undefined) => {
    if (!hit) return;
    setOpen(false);
    router.push(docHref(hit.article.slug, hit.match?.anchor));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = Math.max(
        0,
        Math.min(
          hits.length - 1,
          active + (event.key === "ArrowDown" ? 1 : -1),
        ),
      );
      setActive(next);
      dialogRef.current
        ?.querySelector(`[data-doc-index="${next}"]`)
        ?.scrollIntoView({ block: "nearest" });
    }
    if (event.key === "Enter" && hits.length) {
      event.preventDefault();
      go(hits[active]);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-circle btn-sm"
        onClick={show}
        aria-label="Ayuda"
        title="Ayuda (Ctrl + K)"
      >
        <CircleHelp className="size-5" aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        className="modal modal-top sm:modal-middle"
        onClose={() => setOpen(false)}
        aria-label="Ayuda"
      >
        <div
          className="modal-box flex max-h-[80vh] w-full max-w-2xl flex-col gap-3 p-4"
          onKeyDown={onKeyDown}
        >
          <label className="input input-lg w-full">
            <Search className="size-5 opacity-60" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              autoComplete="off"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              placeholder="¿Qué quieres hacer? Ej.: facturar pedido de venta"
              aria-label="Buscar en la ayuda"
            />
            <kbd className="kbd kbd-sm hidden sm:inline-flex">Esc</kbd>
          </label>
          <div className="min-h-24 overflow-y-auto">
            {!lib ? (
              <div className="flex justify-center py-8">
                <span className="loading loading-dots" aria-label="Cargando" />
              </div>
            ) : (
              <>
                {!query.trim() && (
                  <p className="text-base-content/60 px-1 pb-1 text-xs font-semibold uppercase">
                    {hits.length
                      ? "En esta pantalla"
                      : "Escribe lo que quieres hacer"}
                  </p>
                )}
                {query.trim() && !hits.length && (
                  <p className="text-base-content/60 py-6 text-center text-sm">
                    Sin resultados. Prueba con otras palabras.
                  </p>
                )}
                <DocResults
                  hits={hits}
                  active={active}
                  onPick={() => setOpen(false)}
                />
              </>
            )}
          </div>
          <div className="text-base-content/60 flex flex-wrap items-center justify-between gap-2 border-t border-base-200 pt-3 text-xs">
            <span>
              <kbd className="kbd kbd-xs">↑</kbd>{" "}
              <kbd className="kbd kbd-xs">↓</kbd> para moverte ·{" "}
              <kbd className="kbd kbd-xs">Enter</kbd> para abrir
            </span>
            <Link
              href={
                query.trim()
                  ? `${DOCS_PATH}?q=${encodeURIComponent(query.trim())}`
                  : DOCS_PATH
              }
              className="link flex items-center gap-1"
              onClick={() => setOpen(false)}
            >
              <BookOpen className="size-3.5" aria-hidden="true" />
              Toda la documentación
            </Link>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label="Cerrar">
            cerrar
          </button>
        </form>
      </dialog>
    </>
  );
}
