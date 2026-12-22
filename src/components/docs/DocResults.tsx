"use client";

import { CornerDownLeft } from "lucide-react";
import Link from "next/link";
import {
  DOC_KIND_LABELS,
  DOC_MODULE_LABELS,
  docHref,
  type IDocArticle,
} from "@/lib/docs";
import { DOC_MODULE_ICONS, DOC_MODULE_TONE } from "./docIcons";

export interface IDocHit {
  article: IDocArticle;
  match?: { label: string; anchor: string } | null;
}

/** Lista de resultados (buscador de la página y de Ctrl+K). active: el resaltado con las flechas. */
export default function DocResults({
  hits,
  active = -1,
  onPick,
}: {
  hits: IDocHit[];
  active?: number;
  onPick?: () => void;
}) {
  return (
    <ul className="flex flex-col gap-1" role="listbox">
      {hits.map((hit, index) => {
        const Icon = DOC_MODULE_ICONS[hit.article.module];
        return (
          <li
            key={hit.article.slug}
            role="option"
            aria-selected={index === active}
          >
            <Link
              href={docHref(hit.article.slug, hit.match?.anchor)}
              onClick={onPick}
              data-doc-index={index}
              className={`flex items-start gap-3 rounded-box p-3 transition-colors hover:bg-base-200 ${index === active ? "bg-base-200 ring-primary ring-1" : ""}`}
            >
              <span
                className={`badge badge-soft mt-0.5 size-8 shrink-0 p-0 ${DOC_MODULE_TONE[hit.article.module]}`}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium leading-snug">
                  {hit.article.title}
                </span>
                <span className="text-base-content/70 line-clamp-2 text-sm">
                  {hit.article.summary}
                </span>
                <span className="text-base-content/50 flex flex-wrap items-center gap-x-2 text-xs">
                  <span>{DOC_MODULE_LABELS[hit.article.module]}</span>·
                  <span>{DOC_KIND_LABELS[hit.article.kind]}</span>
                  {hit.match && (
                    <span className="text-primary">→ {hit.match.label}</span>
                  )}
                </span>
              </span>
              {index === active && (
                <CornerDownLeft
                  className="text-base-content/40 mt-1 size-4 shrink-0"
                  aria-hidden="true"
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
