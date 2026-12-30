"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/** Solo pantallas del ERP: "/app/..." sin subir de carpeta ni salir del sitio. */
const isAppHref = (href: string | undefined): href is string => {
  if (!href?.startsWith("/app/") || href.includes("\\")) return false;
  return new URL(href, "https://erp.invalid").pathname.startsWith("/app/");
};

const Heading = ({ children }: { children?: ReactNode }) => <h3>{children}</h3>;

const components: Components = {
  // El título de la página ya es h1: los de la respuesta van debajo
  h1: Heading,
  h2: Heading,
  // Un enlace a otro sitio podría sacar datos o engañar: se queda como texto
  a: ({ href, children }) =>
    isAppHref(href) ? (
      <Link href={href} prefetch={false}>
        {children}
      </Link>
    ) : (
      <span>{children}</span>
    ),
  // Una imagen se descargaría sola de otro sitio: queda su descripción
  img: ({ alt }) => (alt ? <span>{alt}</span> : null),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Tabla de la respuesta">
      <table className="my-0!">{children}</table>
    </div>
  ),
};

const plugins = [remarkGfm];

/** Respuesta de la IA. Sin HTML: lo que venga como etiquetas se muestra como texto. */
export default function AiMarkdown({ text }: { text: string }) {
  return (
    <div className="prose prose-sm rich-text max-w-none break-words">
      <Markdown remarkPlugins={plugins} components={components}>
        {text}
      </Markdown>
    </div>
  );
}
