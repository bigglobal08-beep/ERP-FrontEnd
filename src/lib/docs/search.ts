import type { IDocAccess, IDocArticle } from "./types";

/**
 * Buscador de la documentación: corre en el navegador, sin back ni servicios externos. Sin acentos ni mayúsculas, con
 * frases del negocio como una sola palabra ("orden de compra" → oc) y sinónimos ("facturar" encuentra "timbrar").
 * Cada palabra de la búsqueda debe aparecer en el artículo (si ninguno las tiene todas, basta con alguna). Pesa más
 * el título que las palabras clave, el resumen y el texto.
 */

const STOPWORDS = new Set(
  "a al como con de del el en es esta este la las lo los me mi mis o para pero por que se si su sus un una uno unos unas y ya hay hacer hago hace puedo quiero necesito donde cual cuales cuando dar doy algo".split(
    " ",
  ),
);

/** Frases que valen como una palabra (ya sin acentos). */
const PHRASES: [RegExp, string][] = [
  [/\bordenes? de compra\b/g, "oc"],
  [/\bordenes? de venta\b/g, "pedido"],
  [/\bnotas? de credito\b/g, "notacredito"],
  [/\bcartas? porte\b/g, "cartaporte"],
  [/\bpublico en general\b/g, "global"],
  [/\btipos? de cambio\b/g, "tipocambio"],
  [/\bcuentas? por cobrar\b/g, "cobranza"],
  [/\bcuentas? por pagar\b/g, "porpagar"],
  [/\bestados? de cuenta\b/g, "estadocuenta"],
  [/\bcomplementos? de pago\b/g, "complemento"],
  [/\bpronto pago\b/g, "prontopago"],
  [/\bcondicion(es)? de pago\b/g, "prontopago"],
  [/\bunidad(es)? de medida\b/g, "unidadmedida"],
  [/\blistas? de precios?\b/g, "listaprecio"],
  [/\bcarga inicial\b/g, "cargainicial"],
  [/\bhoras? extra\b/g, "horaextra"],
  [/\breloj checador\b/g, "checador"],
  [/\bolvide (mi )?contrasena\b/g, "recuperar contrasena"],
  [/\bsin conexion\b/g, "offline"],
];

/** Grupos de palabras equivalentes (raíces sin acentos). */
const SYNONYMS: string[][] = [
  ["factur", "timbr", "cfdi", "comprobante"],
  ["pedido", "venta", "vender"],
  ["cotiz", "presupuesto", "propuesta"],
  ["oc", "compra", "comprar"],
  ["product", "articulo", "sku", "material", "mercancia"],
  ["inventario", "existencia", "stock"],
  ["almacen", "bodega"],
  ["traspas", "transfer", "mover"],
  ["surt", "picking", "preparar"],
  ["envio", "entreg", "embarc", "despach", "repart"],
  ["devol", "devuel", "regres"],
  ["cobr", "abono", "complemento"],
  ["pag", "liquid"],
  ["notacredito", "bonific"],
  ["usuario", "acceso", "permiso", "rol"],
  ["contrasena", "password", "clave"],
  ["cancel", "anul"],
  ["conteo", "contar", "fisico"],
  ["merma", "faltante", "sobrante"],
  ["cartaporte", "viaje", "traslado"],
  ["vehiculo", "camion", "unidad", "tracto"],
  ["chofer", "operador", "conductor"],
  ["sucursal", "tienda", "matriz"],
  ["falta", "ausencia", "inasistencia"],
  ["checad", "asistencia", "checador"],
  ["correo", "email", "mail"],
  ["import", "excel", "plantilla", "masiv"],
  ["export", "descarg"],
  ["dolar", "usd", "moneda", "tipocambio"],
  ["anticipo", "adelanto"],
  ["global", "mostrador"],
  ["retencion", "isr"],
  ["recib", "recepcion", "llego", "llegada"],
  ["acomod", "ubicacion", "rack"],
  ["cliente", "comprador"],
  ["proveedor", "acreedor"],
  ["cobranza", "adeudo", "saldo", "debe"],
  ["porpagar", "adeudo", "saldo"],
  ["prontopago", "descuento"],
  ["apariencia", "tema", "colores"],
  ["vacacion", "descanso"],
  ["servicio", "mano de obra"],
];

export function normalize(text: string): string {
  let value = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[«»"“”'’`*()[\]|:;,.¿?¡!/\\]+/g, " ");
  for (const [pattern, replacement] of PHRASES)
    value = value.replace(pattern, replacement);
  return value;
}

export function tokenize(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9ñ]+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

/** Dos palabras son la misma si una empieza con la otra (desde 3 letras) o comparten las primeras 5. */
const sameWord = (a: string, b: string) => {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 3 && long.startsWith(short)) return true;
  return short.length >= 5 && long.slice(0, 5) === short.slice(0, 5);
};

interface IVariant {
  word: string;
  /** Qué tan buena es la coincidencia: la palabra misma 1, su raíz 0.85, un sinónimo 0.5. */
  quality: number;
}

/** La palabra y sus sinónimos. */
function expand(token: string): IVariant[] {
  const out = new Map<string, number>([[token, 1]]);
  for (const group of SYNONYMS) {
    if (!group.some((word) => sameWord(word, token))) continue;
    for (const word of group)
      if (!out.has(word)) out.set(word, sameWord(word, token) ? 0.85 : 0.5);
  }
  return [...out].map(([word, quality]) => ({ word, quality }));
}

/** Calidad de una palabra del texto contra la de la búsqueda: igual 1, empieza con ella 0.9, misma raíz 0.75. */
function closeness(token: string, word: string): number {
  if (token === word) return 1;
  const [short, long] =
    token.length <= word.length ? [token, word] : [word, token];
  if (short.length >= 3 && long.startsWith(short)) return 0.9;
  if (short.length >= 5 && long.slice(0, 5) === short.slice(0, 5)) return 0.75;
  // Misma raíz de 4 letras en palabras cortas (cobro / cobrar)
  return short.length === 5 && long.slice(0, 4) === short.slice(0, 4) ? 0.7 : 0;
}

interface IIndexed {
  article: IDocArticle;
  fields: { tokens: string[]; weight: number }[];
  /** Palabras clave ya normalizadas (frases), para premiar la búsqueda que coincide con una completa. */
  phrases: string[];
  /** Pasos y secciones, para decir en cuál está lo que se buscó. */
  parts: { label: string; anchor: string; tokens: string[] }[];
}

const stripMarks = (text: string) =>
  text.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, "$1");

function indexArticle(article: IDocArticle): IIndexed {
  const body = [
    ...(article.before ?? []),
    ...(article.steps ?? []).flatMap((step) => [step.body, step.tip ?? ""]),
    ...(article.sections ?? []).flatMap((section) =>
      Array.isArray(section.body) ? section.body : [section.body],
    ),
    ...(article.links ?? []).map((link) => link.text),
    ...(article.faqs ?? []).flatMap((faq) => [faq.q, faq.a]),
    ...(article.flow?.states ?? [])
      .concat(article.flow?.exits ?? [])
      .flatMap((state) => [state.label, state.note ?? ""]),
  ].map(stripMarks);
  return {
    article,
    phrases: (article.keywords ?? []).map((keyword) =>
      tokenize(keyword).join(" "),
    ),
    fields: [
      { tokens: tokenize(article.title), weight: 8 },
      { tokens: tokenize((article.keywords ?? []).join(" ")), weight: 5 },
      { tokens: tokenize(article.summary), weight: 3 },
      {
        tokens: tokenize(
          [
            ...(article.steps ?? []).map((step) => step.title),
            ...(article.sections ?? []).map((s) => s.title),
          ].join(" "),
        ),
        weight: 2,
      },
      { tokens: tokenize(body.join(" ")), weight: 1 },
    ],
    parts: [
      ...(article.steps ?? []).map((step, index) => ({
        label: `Paso ${index + 1}: ${step.title}`,
        anchor: `paso-${index + 1}`,
        tokens: tokenize(`${step.title} ${stripMarks(step.body)}`),
      })),
      ...(article.sections ?? []).map((section, index) => ({
        label: section.title,
        anchor: `seccion-${index + 1}`,
        tokens: tokenize(
          `${section.title} ${stripMarks(Array.isArray(section.body) ? section.body.join(" ") : section.body)}`,
        ),
      })),
      ...(article.faqs ?? []).map((faq, index) => ({
        label: faq.q,
        anchor: `pregunta-${index + 1}`,
        tokens: tokenize(`${faq.q} ${faq.a}`),
      })),
    ],
  };
}

const cache = new WeakMap<IDocArticle[], IIndexed[]>();
const indexOf = (articles: IDocArticle[]) => {
  let index = cache.get(articles);
  if (!index) {
    index = articles.map(indexArticle);
    cache.set(articles, index);
  }
  return index;
};

export interface IDocResult {
  article: IDocArticle;
  score: number;
  /** Paso, sección o pregunta donde más coincide (para ir directo). */
  match: { label: string; anchor: string } | null;
}

/** Mejor coincidencia de una palabra de la búsqueda (con sus variantes) en una lista de palabras: 0 = no está. */
function best(tokens: string[], variants: IVariant[]): number {
  let top = 0;
  for (const token of tokens)
    for (const variant of variants)
      top = Math.max(top, closeness(token, variant.word) * variant.quality);
  return top;
}

export function searchDocs(
  articles: IDocArticle[],
  query: string,
  limit = 20,
): IDocResult[] {
  const words = [...new Set(tokenize(query))];
  if (!words.length) return [];
  const variants = words.map(expand);
  const scored = indexOf(articles).map((item) => {
    let score = 0;
    let matched = 0;
    for (const group of variants) {
      let top = 0;
      for (const field of item.fields)
        top = Math.max(top, field.weight * best(field.tokens, group));
      if (top) matched++;
      score += top;
    }
    // La búsqueda es una de sus palabras clave (o parte de una): justo lo que buscaba
    const phrase = words.join(" ");
    if (
      words.length > 1 &&
      item.phrases.some((keyword) => keyword.includes(phrase))
    )
      score += 8;
    // Todas las palabras en el título: también
    if (
      words.length > 1 &&
      variants.every((group) => best(item.fields[0].tokens, group) >= 0.75)
    )
      score += 6;
    // Las de "cómo hacer" primero en empates
    if (item.article.kind === "howto") score += 0.25;
    // El paso, sección o pregunta que más coincide; entre los que coinciden casi igual, el primero
    const parts = item.parts.map((p) => ({
      p,
      n: variants.reduce((sum, group) => sum + best(p.tokens, group), 0),
    }));
    const top = Math.max(0, ...parts.map((x) => x.n));
    const part =
      top > 0 ? (parts.find((x) => x.n >= top * 0.8)?.p ?? null) : null;
    // Cuenta mucho cuántas palabras de la búsqueda tiene (no todas son obligatorias)
    const coverage = matched / words.length;
    return {
      article: item.article,
      score: score * coverage * coverage,
      matched,
      match: part ? { label: part.label, anchor: part.anchor } : null,
    };
  });
  // Se descartan los que apenas rozan (una palabra por sinónimo en un texto largo)
  const floor =
    Math.max(0, ...scored.map((item) => item.score)) *
    (words.length > 1 ? 0.15 : 0.2);
  return scored
    .filter((item) => item.matched > 0 && item.score > floor)
    .sort(
      (a, b) =>
        b.score - a.score || a.article.title.localeCompare(b.article.title),
    )
    .slice(0, limit)
    .map(({ article, score, match }) => ({ article, score, match }));
}

/** ¿Lo puede ver? Lo que su empresa tiene contratado y él puede leer (su menú), y Ajustes solo el dueño. */
export function canSeeDoc(article: IDocArticle, access: IDocAccess): boolean {
  if (article.ownerOnly && !access.owner) return false;
  if (!article.requires?.length) return true;
  return article.requires.some((href) =>
    access.hrefs.some((own) => own === href || own.startsWith(`${href}/`)),
  );
}

/** Artículos de una pantalla (el más específico primero). */
export function docsForScreen(
  articles: IDocArticle[],
  pathname: string,
): IDocArticle[] {
  const path = pathname.replace(/\/+$/, "");
  return articles
    .map((article) => ({
      article,
      length: Math.max(
        0,
        ...(article.screens ?? [])
          .filter((screen) => path === screen || path.startsWith(`${screen}/`))
          .map((screen) => screen.length),
      ),
    }))
    .filter((item) => item.length > 0)
    .sort(
      (a, b) =>
        b.length - a.length ||
        (a.article.kind === "overview" ? 1 : 0) -
          (b.article.kind === "overview" ? 1 : 0),
    )
    .map((item) => item.article);
}
