"use client";

import { Search, SearchX } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DOC_KIND_LABELS,
  DOC_MODULES,
  docHref,
  searchDocs,
  type DocModuleKey,
  type IDocArticle,
} from "@/lib/docs";
import DocResults from "./DocResults";
import { DOC_MODULE_ICONS, DOC_MODULE_TONE } from "./docIcons";

/** Búsquedas de ejemplo: enseñan que se puede escribir como se habla. */
const EXAMPLES = [
  "facturar pedido de venta",
  "recibir mercancía",
  "traspaso entre sucursales",
  "dar permisos a un usuario",
  "nota de crédito",
  "hacer un conteo",
];

const setUrl = (params: Record<string, string | null>) => {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  // Sin navegar: el índice y la búsqueda viven en el navegador
  window.history.replaceState(window.history.state, "", url);
};

/** Portada de la Documentación: buscador y, sin búsqueda, el índice por módulo. */
export default function DocsHome({
  articles,
  initialQuery,
  initialModule,
}: {
  articles: IDocArticle[];
  initialQuery: string;
  initialModule: DocModuleKey | null;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [module, setModule] = useState<DocModuleKey | null>(initialModule);
  const hits = useMemo(() => searchDocs(articles, query), [articles, query]);
  const modules = DOC_MODULES.map((item) => ({
    ...item,
    articles: articles.filter((article) => article.module === item.key),
  })).filter((item) => item.articles.length);
  const shown = module
    ? modules.filter((item) => item.key === module)
    : modules;

  const search = (value: string) => {
    setQuery(value);
    setUrl({ q: value.trim() || null });
  };
  const pickModule = (value: DocModuleKey | null) => {
    setModule(value);
    setUrl({ module: value });
  };

  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <div className="bg-base-200/60 rounded-box flex flex-col gap-3 p-4 md:p-6">
        <label className="input input-lg w-full">
          <Search className="size-5 opacity-60" aria-hidden="true" />
          <input
            type="search"
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(event) => search(event.target.value)}
            placeholder="¿Qué quieres hacer? Ej.: facturar pedido de venta"
            aria-label="Buscar en la documentación"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-base-content/60">Prueba:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="btn btn-xs btn-ghost border-base-300 font-normal"
              onClick={() => search(example)}
            >
              {example}
            </button>
          ))}
        </div>
        <p className="text-base-content/60 text-xs">
          Desde cualquier pantalla: el botón <strong>?</strong> de la barra o{" "}
          <kbd className="kbd kbd-xs">Ctrl</kbd> +{" "}
          <kbd className="kbd kbd-xs">K</kbd>.
        </p>
      </div>

      {query.trim() ? (
        hits.length ? (
          <section aria-label="Resultados" className="flex flex-col gap-2">
            <p className="text-base-content/60 text-sm">
              {hits.length} {hits.length === 1 ? "artículo" : "artículos"} para
              «{query.trim()}»
            </p>
            <DocResults hits={hits} />
          </section>
        ) : (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <SearchX
              className="text-base-content/40 size-10"
              aria-hidden="true"
            />
            <p className="font-medium">No encontramos «{query.trim()}»</p>
            <p className="text-base-content/60 text-sm">
              Prueba con otras palabras (ej. «cobrar» en lugar de «abono») o
              revisa el índice.
            </p>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => search("")}
            >
              Ver el índice
            </button>
          </div>
        )
      ) : (
        <>
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Módulos"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!module}
              className={`btn btn-sm ${!module ? "btn-primary" : "btn-ghost"}`}
              onClick={() => pickModule(null)}
            >
              Todos
            </button>
            {modules.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={module === item.key}
                className={`btn btn-sm ${module === item.key ? "btn-primary" : "btn-ghost"}`}
                onClick={() => pickModule(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((item) => {
              const Icon = DOC_MODULE_ICONS[item.key];
              return (
                <section
                  key={item.key}
                  className="card card-border bg-base-100"
                >
                  <div className="card-body gap-3 p-4">
                    <header className="flex items-start gap-3">
                      <span
                        className={`badge badge-soft size-10 shrink-0 p-0 ${DOC_MODULE_TONE[item.key]}`}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="font-semibold">{item.label}</h2>
                        <p className="text-base-content/70 text-sm">
                          {item.description}
                        </p>
                      </div>
                    </header>
                    <ul className="flex flex-col">
                      {item.articles.map((article) => (
                        <li key={article.slug}>
                          <Link
                            href={docHref(article.slug)}
                            className="hover:bg-base-200 -mx-2 flex items-baseline justify-between gap-2 rounded-field px-2 py-1.5 text-sm"
                          >
                            <span>{article.title}</span>
                            <span className="text-base-content/50 shrink-0 text-xs">
                              {DOC_KIND_LABELS[article.kind]}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
      <p className="text-base-content/50 text-xs">
        Solo ves los temas de los módulos que tu empresa tiene y que puedes
        usar. ¿Algo no coincide con lo que ves en pantalla? Avísale a tu
        administrador.
      </p>
    </div>
  );
}
