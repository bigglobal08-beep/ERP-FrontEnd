export type ProductType = "good" | "service";

export const PRODUCT_TYPES: { value: ProductType; label: string }[] = [
  { value: "good", label: "Bien (inventariable)" },
  { value: "service", label: "Servicio" },
];

// Política de facturación: se factura lo pedido o solo lo entregado
export type InvoicePolicy = "ordered" | "delivered";

export const INVOICE_POLICIES: { value: InvoicePolicy; label: string }[] = [
  { value: "ordered", label: "Cantidades ordenadas" },
  { value: "delivered", label: "Cantidades entregadas" },
];

export const productTypeLabel = (type: ProductType) =>
  type === "service" ? "Servicio" : "Bien";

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
  tags: string[];
  satProductKey: string | null;
  invoicePolicy: InvoicePolicy;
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
export type ProductLabels = { brands: string[]; categories: string[]; tags: string[] };
