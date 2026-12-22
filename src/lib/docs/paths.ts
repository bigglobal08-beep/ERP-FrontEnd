/** Rutas de la Documentación (sin importar los artículos: se usan en la barra y en componentes ligeros). */
export const DOCS_PATH = "/app/settings/help";
export const docHref = (slug: string, anchor?: string | null) =>
  `${DOCS_PATH}/${slug}${anchor ? `#${anchor}` : ""}`;
