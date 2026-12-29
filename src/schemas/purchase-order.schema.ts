import { z } from "zod";
import type { IPurchaseOrder, PurchaseOrderInput } from "@/lib/purchases/interface";
import { paymentTermRow, toPaymentTermRows, toPaymentTermsInput } from "./supplier.schema";

// Mismas reglas que el validador del back (purchases.validator.ts). productLabel solo es para mostrar el producto elegido.
const lineSchema = z.object({
  id: z.string(),
  productId: z.string().min(1, "Elige el producto"),
  // Solo para mostrar: SKU (primera columna) y nombre del producto (Descripción, no editable)
  productSku: z.string(),
  productLabel: z.string(),
  description: z.string().trim().max(300, "Máximo 300 caracteres"),
  quantity: z.number("Indica la cantidad").positive("Debe ser mayor a cero").nullable(),
  unitPrice: z.number("Indica el precio").min(0, "No puede ser negativo").nullable(),
  discount: z.number("Debe ser un número").min(0, "De 0 a 100").max(100, "De 0 a 100").nullable(),
  taxIds: z.array(z.string()).max(10),
});

export const purchaseOrderSchema = z
  .object({
    supplierId: z.string().min(1, "Elige el proveedor"),
    supplierLabel: z.string(),
    warehouseId: z.string().min(1, "Elige el almacén"),
    buyerId: z.string().nullable(),
    currency: z.enum(["MXN", "USD"]),
    exchangeRate: z.number("Debe ser un número").positive("Debe ser mayor a cero").nullable(),
    date: z.string().min(1, "Indica la fecha"),
    expectedDate: z.string().nullable(),
    supplierReference: z.string().trim().max(80, "Máximo 80 caracteres"),
    notes: z.string().trim().max(2000, "Máximo 2000 caracteres"),
    pickup: z.boolean(),
    pickupPlace: z.string().trim().max(300, "Máximo 300 caracteres"),
    lines: z.array(lineSchema).min(1, "Agrega al menos un renglón").max(500),
    // Copia editable del tabulador de pronto pago del proveedor
    paymentTerms: z.array(paymentTermRow).max(20, "Máximo 20 condiciones"),
  })
  .superRefine((values, ctx) => {
    if (values.currency === "USD" && !values.exchangeRate) ctx.addIssue({ code: "custom", path: ["exchangeRate"], message: "Captura el tipo de cambio" });
    values.lines.forEach((line, index) => {
      if (line.quantity === null) ctx.addIssue({ code: "custom", path: ["lines", index, "quantity"], message: "Indica la cantidad" });
      if (line.unitPrice === null) ctx.addIssue({ code: "custom", path: ["lines", index, "unitPrice"], message: "Indica el precio" });
    });
  });

export type PurchaseOrderSchemaInput = z.input<typeof purchaseOrderSchema>;
export type PurchaseOrderSchemaType = z.output<typeof purchaseOrderSchema>;
export type PurchaseLineValues = PurchaseOrderSchemaInput["lines"][number];

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

export const newPurchaseLine = (): PurchaseLineValues => ({
  id: "",
  productId: "",
  productSku: "",
  productLabel: "",
  description: "",
  quantity: null,
  unitPrice: null,
  discount: 0,
  taxIds: [],
});

export const toPurchaseOrderValues = (order?: IPurchaseOrder, defaults: { warehouseId?: string; buyerId?: string } = {}): PurchaseOrderSchemaInput => ({
  supplierId: order?.supplier.id ?? "",
  supplierLabel: order ? `${order.supplier.code} · ${order.supplier.name}` : "",
  warehouseId: order?.warehouseId ?? defaults.warehouseId ?? "",
  // Alta: el comprador es el usuario de la sesión
  buyerId: order ? order.buyerId : (defaults.buyerId ?? null),
  currency: order?.currency ?? "MXN",
  exchangeRate: order?.exchangeRate ?? null,
  date: order?.date ?? today(),
  expectedDate: order?.expectedDate ?? null,
  supplierReference: order?.supplierReference ?? "",
  notes: order?.notes ?? "",
  pickup: order?.pickup ?? false,
  pickupPlace: order?.pickupPlace ?? "",
  paymentTerms: toPaymentTermRows(order?.paymentTerms),
  lines: (order?.lines ?? []).map((line) => ({
    id: line.id,
    productId: line.productId,
    productSku: line.product?.sku ?? "",
    productLabel: line.product?.name ?? line.description,
    description: line.description,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    discount: line.discount,
    taxIds: line.taxIds,
  })),
});

export const toPurchaseOrderInput = (values: PurchaseOrderSchemaType): PurchaseOrderInput => ({
  supplierId: values.supplierId,
  warehouseId: values.warehouseId,
  buyerId: values.buyerId,
  currency: values.currency,
  exchangeRate: values.currency === "USD" ? values.exchangeRate : null,
  date: values.date,
  expectedDate: values.expectedDate || null,
  supplierReference: values.supplierReference || null,
  notes: values.notes || null,
  pickup: values.pickup,
  pickupPlace: (values.pickup && values.pickupPlace) || null,
  paymentTerms: toPaymentTermsInput(values.paymentTerms),
  lines: values.lines.map((line) => ({
    ...(line.id && { id: line.id }),
    productId: line.productId,
    // La descripción es el nombre del producto (no se edita): el back la toma del producto
    description: null,
    quantity: line.quantity!,
    unitPrice: line.unitPrice!,
    discount: line.discount ?? 0,
    taxIds: line.taxIds,
  })),
});
