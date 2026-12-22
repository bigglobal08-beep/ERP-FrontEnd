import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { DOCS_PATH } from "@/lib/docs/paths";

/**
 * Texto de un artículo con su formato mínimo: **negritas**, «Botón» (nombre de un botón, pestaña o menú; se ve como
 * etiqueta) y [[slug|texto]] (liga a otro artículo).
 */
const TOKEN = /(\*\*[^*]+\*\*|«[^»]+»|\[\[[^|\]]+\|[^\]]+\]\])/g;

export default function DocText({ text }: { text: string }) {
  const parts = text.split(TOKEN).filter(Boolean);
  return (
    <>
      {parts.map((part, index): ReactNode => {
        if (part.startsWith("**"))
          return <strong key={index}>{part.slice(2, -2)}</strong>;
        if (part.startsWith("«"))
          return (
            <span
              key={index}
              className="badge badge-soft badge-primary badge-sm mx-0.5 h-auto py-0.5 align-baseline font-medium whitespace-normal"
            >
              {part.slice(1, -1)}
            </span>
          );
        if (part.startsWith("[[")) {
          const [slug, label] = part.slice(2, -2).split("|");
          return (
            <Link
              key={index}
              href={`${DOCS_PATH}/${slug}`}
              className="link link-primary"
            >
              {label}
            </Link>
          );
        }
        return <Fragment key={index}>{part}</Fragment>;
      })}
    </>
  );
}
