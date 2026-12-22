/**
 * Documentación del ERP (Ajustes › Documentación). Los artículos son datos tipados en `articles/`, uno por tema, y se
 * versionan con el código: quien cambia una pantalla actualiza su artículo en el mismo commit.
 *
 * Texto con formato mínimo (ver DocText): **negritas**, «Botón» (nombre de un botón o pestaña) y [[slug|texto]] (liga a
 * otro artículo).
 */

/** Grupo del índice (un módulo o un tema transversal). */
export type DocModuleKey =
  | "start"
  | "sales"
  | "purchases"
  | "inventory"
  | "invoicing"
  | "payables"
  | "catalogs"
  | "branches"
  | "fleet"
  | "hr"
  | "settings";

/** Cómo hacer (pasos), Cómo funciona (concepto, estados) o Visión general del módulo. */
export type DocKind = "howto" | "concept" | "overview";

export interface IDocStep {
  title: string;
  body: string;
  /** "Llévame ahí": pantalla donde se hace el paso. */
  href?: string;
  /** Nota corta al pie del paso (aviso, atajo). */
  tip?: string;
}

/** Estado de un flujo. tone colorea el chip; module dice a qué módulo pertenece (flujos de punta a punta). */
export interface IDocFlowState {
  label: string;
  note?: string;
  tone?: "neutral" | "info" | "success" | "warning" | "error";
  module?: DocModuleKey;
}

export interface IDocFlow {
  title?: string;
  states: IDocFlowState[];
  /** Salidas del flujo (Cancelado, Rechazado…), se muestran aparte. */
  exits?: IDocFlowState[];
}

/** "Se conecta con": qué recibe o qué provoca en otro módulo. */
export interface IDocLink {
  module: DocModuleKey;
  text: string;
  /** Artículo donde se explica. */
  slug?: string;
}

export interface IDocSection {
  title: string;
  /** Un párrafo o una lista de viñetas. */
  body: string | string[];
}

export interface IDocArticle {
  slug: string;
  title: string;
  module: DocModuleKey;
  kind: DocKind;
  /** Una o dos frases: sale en el buscador. */
  summary: string;
  /** Palabras con las que la gente lo buscaría (además del título y el texto). */
  keywords?: string[];
  /**
   * Pantallas que explica (prefijos de ruta, ej. "/app/sales/orders"): el botón "?" de la barra las usa para ofrecer
   * el artículo y la primera es el "Ir a la pantalla".
   */
  screens?: string[];
  /**
   * Submenús que deben estar en el menú del usuario para que el artículo se vea (basta uno). Así solo ve lo que su
   * empresa tiene contratado y él puede leer. Vacío o sin definir: todos.
   */
  requires?: string[];
  /** Solo para el dueño (Ajustes de la empresa). */
  ownerOnly?: boolean;
  /** Permiso que se necesita, en palabras. */
  permission?: string;
  /** Antes de empezar. */
  before?: string[];
  steps?: IDocStep[];
  flow?: IDocFlow;
  sections?: IDocSection[];
  links?: IDocLink[];
  faqs?: { q: string; a: string }[];
  related?: string[];
}

export interface IDocModule {
  key: DocModuleKey;
  label: string;
  description: string;
}

/** Contexto de quien lee: lo que tiene en su menú y si es el dueño. */
export interface IDocAccess {
  hrefs: string[];
  owner: boolean;
}
