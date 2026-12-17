import { z } from "zod";
import { convertCurrency } from "@/lib/currency";
import { DEFAULT_CFDI_USE, type IProductPriceOption, type ISaleOrder, type SaleOrderInput } from "@/lib/sales/interface";

// Mismas reglas que el validador del back (sales.validator.ts). productSku, productLabel y pricelist solo son para mostrar.
const lineSchema = z.object({
  id: z.string(),
  productId: z.string().min(1, "Elige el producto"),
  productSku: z.string(),
  productLabel: z.string(),
  // Precios de lista del producto (para el desplegable de cada renglón)
  pricelist: z.array(z.object({ name: z.string(), fixedPrice: z.number(), minQty: z.number(), currency: z.enum(["MXN", "USD"]).optional() })),
  quantity: z.number("Indica la cantidad").positive("Debe ser mayor a cero").nullable(),
  // Nombre del precio de lista elegido; null = precio libre
  priceListName: z.string().nullable(),
  unitPrice: z.number("Indica el precio").min(0, "No puede ser negativo").nullable(),
  discount: z.number("Debe ser un número").min(0, "De 0 a 100").max(100, "De 0 a 100").nullable(),
  taxIds: z.array(z.string()).max(10),
});

export const saleOrderSchema = z
  .object({
    clientId: z.string().min(1, "Elige el cliente"),
    clientLabel: z.string(),
    priceList: z.string().nullable(),
    // Moneda del pedido y tipo de cambio (pesos por dólar); manual = capturado (si la empresa lo permite)
    currency: z.enum(["MXN", "USD"]),
    exchangeRate: z.number().positive("Debe ser mayor a cero").nullable(),
    exchangeRateManual: z.boolean(),
    warehouseId: z.string().min(1, "Elige el almacén"),
    // Vendedor del cliente (solo para mostrar) y Atendió (editable)
    salespersonName: z.string().nullable(),
    attendedById: z.string().nullable(),
    date: z.string().min(1, "Indica la fecha"),
    validUntil: z.string().nullable(),
    expectedDate: z.string().nullable(),
    clientReference: z.string().trim().max(80, "Máximo 80 caracteres"),
    creditDays: z.number("Indica los días").int("Días enteros").min(0, "No puede ser negativo").max(365, "Máximo 365").nullable(),
    paymentForm: z.string().nullable(),
    paymentMethod: z.enum(["PUE", "PPD"]).nullable(),
    cfdiUse: z.string().nullable(),
    noInvoice: z.boolean(),
    shippingMethodId: z.string().nullable(),
    deliveryAddressId: z.string().nullable(),
    notes: z.string().trim().max(2000, "Máximo 2000 caracteres"),
    lines: z.array(lineSchema).min(1, "Agrega al menos un renglón").max(500),
  })
  .superRefine((values, ctx) => {
    values.lines.forEach((line, index) => {
      if (line.quantity === null) ctx.addIssue({ code: "custom", path: ["lines", index, "quantity"], message: "Indica la cantidad" });
      if (line.unitPrice === null) ctx.addIssue({ code: "custom", path: ["lines", index, "unitPrice"], message: "Elige un precio o escríbelo" });
    });
  });

export type SaleOrderSchemaInput = z.input<typeof saleOrderSchema>;
export type SaleOrderSchemaType = z.output<typeof saleOrderSchema>;
export type SaleLineValues = SaleOrderSchemaInput["lines"][number];

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
const addDays = (day: string, days: number) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** Precio de lista convertido a la moneda del pedido (redondeado a 6 decimales, como el back). */
export const priceInCurrency = (price: IProductPriceOption, currency: "MXN" | "USD", rate: number) =>
  Math.round(convertCurrency(price.fixedPrice, price.currency ?? "MXN", currency, rate || 1) * 1e6) / 1e6;

export const newSaleLine = (): SaleLineValues => ({
  id: "",
  productId: "",
  productSku: "",
  productLabel: "",
  pricelist: [] as IProductPriceOption[],
  quantity: null,
  priceListName: null,
  unitPrice: null,
  discount: 0,
  taxIds: [],
});

export const toSaleOrderValues = (
  order?: ISaleOrder,
  defaults: { warehouseId?: string; attendedById?: string; validityDays?: number; shippingMethodId?: string | null } = {},
): SaleOrderSchemaInput => {
  const date = order?.date ?? today();
  return {
    clientId: order?.client.id ?? "",
    clientLabel: order ? `${order.client.code} · ${order.client.name}` : "",
    priceList: order?.priceList ?? null,
    currency: order?.currency ?? "MXN",
    exchangeRate: order && order.currency === "USD" ? order.exchangeRate : null,
    exchangeRateManual: false,
    warehouseId: order?.warehouseId ?? defaults.warehouseId ?? "",
    // Alta: el vendedor es el usuario de la sesión
    salespersonName: order?.salespersonName ?? null,
    // Alta: atiende el usuario de la sesión
    attendedById: order ? order.attendedById : (defaults.attendedById ?? null),
    date,
    validUntil: order ? order.validUntil : addDays(date, defaults.validityDays ?? 15),
    expectedDate: order?.expectedDate ?? null,
    clientReference: order?.clientReference ?? "",
    creditDays: order?.creditDays ?? 0,
    paymentForm: order?.paymentForm ?? null,
    paymentMethod: order?.paymentMethod ?? null,
    cfdiUse: order ? order.cfdiUse : DEFAULT_CFDI_USE,
    noInvoice: order?.noInvoice ?? false,
    shippingMethodId: order ? (order.shippingMethod?.id ?? null) : (defaults.shippingMethodId ?? null),
    deliveryAddressId: order?.deliveryAddress?.id ?? null,
    notes: order?.notes ?? "",
    lines: (order?.lines ?? []).map((line) => ({
      id: line.id,
      productId: line.productId,
      productSku: line.product?.sku ?? "",
      productLabel: line.product?.name ?? line.description,
      // Precios de lista en la moneda del pedido
      pricelist: (line.product?.pricelist ?? []).map((price) => ({
        ...price,
        fixedPrice: priceInCurrency(price, order?.currency ?? "MXN", order?.exchangeRate ?? 1),
        currency: order?.currency ?? "MXN",
      })),
      quantity: line.quantity,
      priceListName: line.priceListName,
      unitPrice: line.unitPrice,
      discount: line.discount,
      taxIds: line.taxIds,
    })),
  };
};

export const toSaleOrderInput = (values: SaleOrderSchemaType): SaleOrderInput => ({
  clientId: values.clientId,
  warehouseId: values.warehouseId,
  attendedById: values.attendedById,
  priceList: values.priceList || null,
  currency: values.currency,
  // El tipo de cambio solo se manda si se capturó a mano; si no, el back toma el del día
  ...(values.currency === "USD" && values.exchangeRateManual && values.exchangeRate ? { exchangeRate: values.exchangeRate } : {}),
  date: values.date,
  validUntil: values.validUntil || null,
  expectedDate: values.expectedDate || null,
  clientReference: values.clientReference || null,
  notes: values.notes || null,
  creditDays: values.creditDays ?? 0,
  paymentForm: values.paymentForm || null,
  paymentMethod: values.paymentMethod || null,
  cfdiUse: values.cfdiUse || null,
  noInvoice: values.noInvoice,
  shippingMethodId: values.shippingMethodId || null,
  deliveryAddressId: values.deliveryAddressId || null,
  lines: values.lines.map((line) => ({
    ...(line.id && { id: line.id }),
    productId: line.productId,
    quantity: line.quantity!,
    // De lista: el back toma el precio de la lista para esa cantidad; libre: el que se escribió
    ...(line.priceListName ? { priceListName: line.priceListName } : { priceListName: null, unitPrice: line.unitPrice! }),
    discount: line.discount ?? 0,
    taxIds: line.taxIds,
  })),
});
