import { z } from "zod";
import { MAX_PRODUCT_IMAGE_BYTES, MAX_PRODUCT_IMAGES, PRODUCT_IMAGE_TYPES, type IProduct, type ProductInput } from "@/lib/products/interface";

// Galería (GalleryItem de FieldImages): File nuevo por subir | imagen que ya existe ({ id, url })
const galleryItem = z.union([
  z
    .instanceof(File)
    .refine((file) => PRODUCT_IMAGE_TYPES.includes(file.type), "Las imágenes deben ser JPG, PNG o WebP")
    .refine((file) => file.size <= MAX_PRODUCT_IMAGE_BYTES, "Cada imagen debe pesar máximo 2 MB"),
  z.object({ id: z.string(), url: z.string().nullable() }),
]);

// Mismas reglas que el validador del back (products.validator.ts)
// Empaque (renglón de FieldOne2many): el back valida además que la unidad no se repita ni sea la base
const packagingRow = z
  .object({
    id: z.string(),
    uomId: z.string().min(1, "Elige la unidad del empaque"),
    quantity: z
      .number("Indica el contenido del empaque")
      .nullable()
      .refine((value) => value !== null && value > 0, "El contenido debe ser mayor que 0"),
    barcode: z.string().trim().max(60, "El código de barras admite máximo 60 caracteres"),
    purchase: z.boolean(),
    sale: z.boolean(),
    active: z.boolean(),
  })
  .refine((row) => row.purchase || row.sale, { message: "Marca el empaque para compras, ventas o ambas", path: ["sale"] });

// Medida opcional (null = sin capturar); mismas reglas que el back
const measure = (label: string) => z.number(`${label} debe ser un número`).min(0, `${label} no puede ser negativo`).nullable();

// Precio de venta (renglón de FieldOne2many); el back valida además que no se repita nombre + cantidad mínima
const priceRow = z.object({
  id: z.string(),
  name: z.string().trim().min(1, "Escribe el nombre del precio").max(60, "El nombre admite máximo 60 caracteres"),
  fixedPrice: z
    .number("Indica el precio")
    .nullable()
    .refine((value) => value !== null && value >= 0, "El precio no puede ser negativo"),
  minQty: z.number("Indica la cantidad mínima").min(0, "La cantidad mínima no puede ser negativa"),
  currency: z.enum(["MXN", "USD"]),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(150, "El nombre admite máximo 150 caracteres"),
    type: z.enum(["good", "service"], "Elige el tipo de producto"),
    sku: z.string().trim().max(60, "El SKU admite máximo 60 caracteres"),
    barcode: z.string().trim().max(60, "El código de barras admite máximo 60 caracteres"),
    description: z.string().trim().max(2000, "La descripción admite máximo 2000 caracteres"),
    category: z.string().trim().max(200, "La categoría admite máximo 200 caracteres"),
    brand: z.string().trim().max(80, "La marca admite máximo 80 caracteres"),
    family: z.string().trim().max(120, "La familia admite máximo 120 caracteres"),
    tags: z.array(z.string().trim().min(1).max(40)).max(20, "Máximo 20 etiquetas"),
    satProductKey: z
      .string()
      .trim()
      .regex(/^(\d{8})?$/, "La clave del SAT son 8 dígitos (c_ClaveProdServ)"),
    invoicePolicy: z.enum(["ordered", "delivered"], "Elige la política de facturación"),
    tracking: z.enum(["none", "lot", "serial"], "Elige la trazabilidad"),
    expiryTracking: z.boolean(),
    requiresInspection: z.boolean(),
    shelfLifeDays: z.number("Debe ser un número").int("Días enteros").min(1, "Al menos 1 día").max(36500, "Máximo 36500 días").nullable(),
    fixedLocations: z
      .array(z.object({ warehouseId: z.string().min(1, "Elige el almacén"), locationId: z.string().min(1, "Elige la ubicación") }))
      .max(50, "Máximo 50 ubicaciones fijas")
      .refine((rows) => new Set(rows.map((row) => row.warehouseId)).size === rows.length, "Un almacén solo puede tener una ubicación fija"),
    taxObject: z.enum(["01", "02", "03"], "Elige el objeto de impuesto"),
    saleTaxIds: z.array(z.string()).max(10, "Máximo 10 impuestos"),
    purchaseTaxIds: z.array(z.string()).max(10, "Máximo 10 impuestos"),
    baseUomId: z.string().min(1, "Elige la unidad base"),
    purchaseUomId: z.string().min(1, "Elige la unidad de compra"),
    saleUomId: z.string().min(1, "Elige la unidad de venta"),
    packagings: z.array(packagingRow).max(20, "Máximo 20 empaques"),
    pricelist: z.array(priceRow).max(50, "Máximo 50 precios"),
    weight: measure("El peso"),
    volume: measure("El volumen"),
    length: measure("El largo"),
    width: measure("El ancho"),
    height: measure("El alto"),
    images: z.array(galleryItem).max(MAX_PRODUCT_IMAGES, `Máximo ${MAX_PRODUCT_IMAGES} imágenes`),
    active: z.boolean(),
  })
  // Objeto 02 lleva al menos un impuesto de venta; 01 y 03 ninguno (mismas reglas que el back)
  .superRefine((values, ctx) => {
    if (values.taxObject === "02" && !values.saleTaxIds.length) {
      ctx.addIssue({ code: "custom", path: ["saleTaxIds"], message: "Con objeto de impuesto 02 agrega al menos un impuesto de venta" });
    }
    if (values.taxObject !== "02" && values.saleTaxIds.length) {
      ctx.addIssue({ code: "custom", path: ["saleTaxIds"], message: `Con objeto ${values.taxObject} el producto no lleva impuestos de venta` });
    }
  });

export type ProductSchemaType = z.infer<typeof productSchema>;

// defaultUomId: unidad base de un producto nuevo (o de uno creado antes de las unidades), normalmente Pieza.
// defaultTaxId: impuesto de venta y compra de un producto nuevo (o anterior a los impuestos), IVA 16%
export const toProductValues = (product?: IProduct, defaultUomId = "", defaultTaxId = ""): ProductSchemaType => ({
  name: product?.name ?? "",
  type: product?.type ?? "good",
  sku: product?.sku ?? "",
  barcode: product?.barcode ?? "",
  description: product?.description ?? "",
  category: product?.category ?? "",
  brand: product?.brand ?? "",
  family: product?.family ?? "",
  tags: product?.tags ?? [],
  satProductKey: product?.satProductKey ?? "",
  invoicePolicy: product?.invoicePolicy ?? "ordered",
  tracking: product?.tracking ?? "none",
  expiryTracking: product?.expiryTracking ?? false,
  shelfLifeDays: product?.shelfLifeDays ?? null,
  requiresInspection: product?.requiresInspection ?? false,
  fixedLocations: product?.fixedLocations ?? [],
  taxObject: product?.taxObject ?? "02",
  saleTaxIds: product?.taxObject ? product.saleTaxIds : defaultTaxId ? [defaultTaxId] : [],
  purchaseTaxIds: product?.taxObject ? product.purchaseTaxIds : defaultTaxId ? [defaultTaxId] : [],
  baseUomId: product?.baseUomId ?? defaultUomId,
  purchaseUomId: product?.purchaseUomId ?? product?.baseUomId ?? defaultUomId,
  saleUomId: product?.saleUomId ?? product?.baseUomId ?? defaultUomId,
  packagings: (product?.packagings ?? []).map((packaging) => ({ ...packaging, barcode: packaging.barcode ?? "" })),
  pricelist: (product?.pricelist ?? []).map((price) => ({ ...price, currency: price.currency ?? "MXN" })),
  weight: product?.weight ?? null,
  volume: product?.volume ?? null,
  length: product?.length ?? null,
  width: product?.width ?? null,
  height: product?.height ?? null,
  images: product?.images.map(({ id, url }) => ({ id, url })) ?? [],
  active: product?.active ?? true,
});

const orNull = (value: string) => value || null;

// La galería no va en el body: se guarda aparte (addProductImage / setProductImages)
export const toProductInput = (values: ProductSchemaType): ProductInput => ({
  name: values.name,
  type: values.type,
  description: values.description,
  tags: values.tags,
  active: values.active,
  sku: orNull(values.sku),
  barcode: orNull(values.barcode),
  category: orNull(values.category),
  brand: orNull(values.brand),
  family: orNull(values.family),
  satProductKey: orNull(values.satProductKey),
  weight: values.weight,
  volume: values.volume,
  length: values.length,
  width: values.width,
  height: values.height,
  invoicePolicy: values.invoicePolicy,
  // Un servicio va sin control; la caducidad solo con lote y la vida útil solo con caducidad (el back también lo ajusta)
  tracking: values.type === "service" ? "none" : values.tracking,
  expiryTracking: values.type !== "service" && values.tracking === "lot" && values.expiryTracking,
  shelfLifeDays: values.type !== "service" && values.tracking === "lot" && values.expiryTracking ? values.shelfLifeDays : null,
  requiresInspection: values.type !== "service" && values.requiresInspection,
  fixedLocations: values.type === "service" ? [] : values.fixedLocations,
  taxObject: values.taxObject,
  saleTaxIds: values.saleTaxIds,
  purchaseTaxIds: values.purchaseTaxIds,
  pricelist: values.pricelist.map((price) => ({ ...price, fixedPrice: price.fixedPrice ?? 0 })),
  baseUomId: values.baseUomId,
  purchaseUomId: values.purchaseUomId,
  saleUomId: values.saleUomId,
  packagings: values.packagings.map((packaging) => ({
    ...packaging,
    quantity: packaging.quantity ?? 0,
    barcode: orNull(packaging.barcode),
  })),
});
