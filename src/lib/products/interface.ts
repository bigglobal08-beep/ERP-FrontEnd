import type { IProductFilters } from "./filters";

export type ProductType = "good" | "service";

export const PRODUCT_TYPES: { value: ProductType; label: string }[] = [
  { value: "good", label: "Bien (inventariable)" },
  { value: "service", label: "Servicio" },
];

// Objeto de impuesto del SAT (c_ObjetoImp)
export type TaxObject = "01" | "02" | "03";

export const TAX_OBJECTS: { value: TaxObject; label: string }[] = [
  { value: "02", label: "02 · Sí objeto de impuesto" },
  { value: "01", label: "01 · No objeto de impuesto" },
  { value: "03", label: "03 · Sí objeto, no obligado al desglose" },
];

// Política de facturación: se factura lo pedido o solo lo entregado
export type InvoicePolicy = "ordered" | "delivered";

export const INVOICE_POLICIES: { value: InvoicePolicy; label: string }[] = [
  { value: "ordered", label: "Cantidades ordenadas" },
  { value: "delivered", label: "Cantidades entregadas" },
];

// Trazabilidad (solo bienes): sin control, por lote (con caducidad opcional) o por número de serie
export type ProductTracking = "none" | "lot" | "serial";

export const PRODUCT_TRACKINGS: { value: ProductTracking; label: string; hint: string }[] = [
  { value: "none", label: "Sin control", hint: "Se cuentan piezas" },
  { value: "lot", label: "Por lote", hint: "Cada entrada dice su lote (y su caducidad, si se controla)" },
  { value: "serial", label: "Por número de serie", hint: "Una pieza por serie; la serie no se repite" },
];

export const productTypeLabel = (type: ProductType) => (type === "service" ? "Servicio" : "Bien");

// Separador de niveles de la categoría, igual que el back ("Soldadura / Electrodos")
export const CATEGORY_SEPARATOR = " / ";

// Imagen de la galería tal como la responde el back: url firmada que caduca en 1 hora (null si R2 no está configurado)
export interface IProductImage {
  id: string;
  url: string | null;
  contentType: string;
  size: number;
  originalName: string | null;
  uploadedAt: string;
}

// Tipos y topes que acepta el back para la galería del producto (la primera imagen es la principal)
export const PRODUCT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_PRODUCT_IMAGES = 5;

// Precio de venta (renglón de pricelist): sin IVA; minQty en unidades base. id vacío = renglón nuevo
export interface IProductPrice {
  id: string;
  name: string;
  fixedPrice: number;
  minQty: number;
  // Moneda del precio (MXN por omisión); en un pedido en otra moneda se convierte con su tipo de cambio
  currency?: "MXN" | "USD";
}

// Empaque del producto (Caja = 25 piezas): contenido en unidades base. id vacío = renglón nuevo
export interface IProductPackaging {
  id: string;
  uomId: string;
  quantity: number;
  barcode: string | null;
  purchase: boolean;
  sale: boolean;
  active: boolean;
}

// Producto tal como lo responde GET /tenant/products/:id
export interface IProduct {
  id: string;
  name: string;
  sku: string | null;
  barcode: string | null;
  type: ProductType;
  description: string;
  category: string | null;
  brand: string | null;
  // Agrupa las presentaciones de un mismo artículo (ej. "Electrodo 7018"); texto con sugerencias, como la marca
  family: string | null;
  tags: string[];
  satProductKey: string | null;
  invoicePolicy: InvoicePolicy;
  // Trazabilidad: la caducidad solo con lote; la vida útil (días) solo con caducidad. No cambia con movimientos
  tracking: ProductTracking;
  expiryTracking: boolean;
  shelfLifeDays: number | null;
  // Compras: lo recibido entra a Cuarentena hasta liberarlo o rechazarlo
  requiresInspection: boolean;
  // Existencia disponible: en la sucursal actual (null sin sucursal) y en toda la empresa. null: sin Inventario o
  // con Existencias ocultas para el usuario. Solo en las respuestas (no se captura)
  stock?: { branch: number | null; global: number } | null;
  /** Ubicación fija por almacén (una por almacén). */
  fixedLocations: { warehouseId: string; locationId: string }[];
  // Ids de la colección taxes; un producto nuevo lleva IVA 16% en los dos
  saleTaxIds: string[];
  purchaseTaxIds: string[];
  // null solo en productos creados antes de los impuestos (al guardarlos toma 02 + IVA 16%)
  taxObject: TaxObject | null;
  // null solo en productos creados antes de las unidades (el back toma Pieza al guardarlos)
  baseUomId: string | null;
  purchaseUomId: string | null;
  saleUomId: string | null;
  packagings: IProductPackaging[];
  pricelist: IProductPrice[];
  // Medidas de una unidad base: peso en kg, volumen en m³, largo/ancho/alto en cm (null = sin capturar)
  weight: number | null;
  volume: number | null;
  length: number | null;
  width: number | null;
  height: number | null;
  images: IProductImage[];
  active: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

// Body de POST y PATCH /tenant/products: '' o null deja el campo vacío
// La galería va aparte (POST y PUT /tenant/products/:id/images)
export type ProductInput = Omit<IProduct, "id" | "images" | "createdBy" | "updatedBy" | "createdAt" | "updatedAt">;

// Marcas, categorías y etiquetas que ya usan los productos (sugerencias del formulario)
export type ProductLabels = { brands: string[]; categories: string[]; tags: string[]; families: string[] };

/** A qué productos aplica una acción en lote: los seleccionados, o todos los que cumplen el filtro de la lista
 * (expected = cuántos mostraba la pantalla; si ya no coincide el back responde 409). */
export type ProductTarget = { ids: string[] } | { filters: IProductFilters; expected: number };

/** Producto que no se pudo eliminar porque ya se usó (el motivo lo da el back). */
export interface IProductBlocked {
  id: string;
  name: string;
  sku: string | null;
  reason: string;
}
