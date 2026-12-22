import { CATALOG_DOCS } from "./articles/catalogs";
import { FLEET_DOCS } from "./articles/fleet";
import { HR_DOCS } from "./articles/hr";
import { INVENTORY_DOCS } from "./articles/inventory";
import { INVOICING_DOCS } from "./articles/invoicing";
import { PAYABLES_DOCS } from "./articles/payables";
import { PURCHASES_DOCS } from "./articles/purchases";
import { SALES_DOCS } from "./articles/sales";
import { SETTINGS_DOCS } from "./articles/settings";
import { START_DOCS } from "./articles/start";
import type { DocModuleKey, IDocArticle, IDocModule } from "./types";

export * from "./types";
export {
  canSeeDoc,
  docsForScreen,
  searchDocs,
  type IDocResult,
} from "./search";

export { DOCS_PATH, docHref } from "./paths";

/** Grupos del índice, en el orden en que se muestran. */
export const DOC_MODULES: IDocModule[] = [
  {
    key: "start",
    label: "Primeros pasos",
    description:
      "Cómo se usa el ERP: menú, listas, fichas, estados y permisos.",
  },
  {
    key: "sales",
    label: "Ventas",
    description:
      "Cotizaciones, pedidos, surtido, envíos y devoluciones de clientes.",
  },
  {
    key: "purchases",
    label: "Compras",
    description:
      "Cotizaciones y órdenes de compra, recepción, cuarentena y devoluciones.",
  },
  {
    key: "inventory",
    label: "Inventario",
    description:
      "Almacenes, ubicaciones, existencias, traspasos, ajustes y conteos.",
  },
  {
    key: "invoicing",
    label: "Facturación de clientes",
    description:
      "Facturas, notas de crédito, cobros, anticipos y cuentas por cobrar.",
  },
  {
    key: "payables",
    label: "Proveedores y pagos",
    description: "Facturas de proveedor, pagos y cuentas por pagar.",
  },
  {
    key: "catalogs",
    label: "Catálogos",
    description: "Productos, unidades, impuestos, clientes y proveedores.",
  },
  {
    key: "branches",
    label: "Sucursales y usuarios",
    description: "Sucursales, usuarios, permisos y almacenes permitidos.",
  },
  {
    key: "fleet",
    label: "Flota y Carta Porte",
    description: "Vehículos, remolques, choferes, viajes y Cartas Porte.",
  },
  {
    key: "hr",
    label: "Recursos humanos",
    description:
      "Empleados, asistencia, faltas, vacaciones, permisos y prenómina.",
  },
  {
    key: "settings",
    label: "Ajustes de la empresa",
    description: "Correo, timbrado fiscal, apariencia y tu cuenta.",
  },
];

export const DOC_MODULE_LABELS = Object.fromEntries(
  DOC_MODULES.map((item) => [item.key, item.label]),
) as Record<DocModuleKey, string>;

export const DOC_KIND_LABELS = {
  howto: "Cómo hacer",
  concept: "Cómo funciona",
  overview: "Visión general",
} as const;

export const DOC_ARTICLES: IDocArticle[] = [
  ...START_DOCS,
  ...SALES_DOCS,
  ...PURCHASES_DOCS,
  ...INVENTORY_DOCS,
  ...INVOICING_DOCS,
  ...PAYABLES_DOCS,
  ...CATALOG_DOCS,
  ...SETTINGS_DOCS,
  ...FLEET_DOCS,
  ...HR_DOCS,
];

export const findDoc = (slug: string) =>
  DOC_ARTICLES.find((article) => article.slug === slug) ?? null;
