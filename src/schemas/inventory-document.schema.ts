import { z } from "zod";
import type { IInventoryDocument, InventoryDocumentInput, InventoryDocumentType, ProductTracking } from "@/lib/inventory/interface";

const splitSerials = (text: string) =>
  text
    .split(/[\n,;]+/)
    .map((serial) => serial.trim())
    .filter(Boolean);

// Renglón: el producto trae su trazabilidad, unidad y decimales (solo para validar y mostrar; no se mandan)
const lineSchema = z
  .object({
    id: z.string(),
    // Ajustes: sobrante o faltante
    direction: z.enum(["in", "out"]).nullable(),
    productId: z.string().min(1, "Elige el producto"),
    productLabel: z.string(),
    // Solo para mostrar en la tabla: SKU (primera columna) y nombre (Descripción)
    productSku: z.string(),
    productName: z.string(),
    tracking: z.enum(["none", "lot", "serial"]),
    expiryTracking: z.boolean(),
    uom: z.string().nullable(),
    decimals: z.number(),
    locationId: z.string().nullable(),
    lotName: z.string().trim().max(60, "Máximo 60 caracteres"),
    expiryDate: z.string().nullable(),
    serialsText: z.string(),
    quantity: z.number("Indica la cantidad").positive("Debe ser mayor a cero").nullable(),
    unitCost: z.number("Debe ser un número").min(0, "No puede ser negativo").nullable(),
    // Traspaso: ubicación en el almacén destino
    destLocationId: z.string().nullable(),
  })
  .superRefine((line, ctx) => {
    if (line.tracking === "lot" && !line.lotName) ctx.addIssue({ code: "custom", path: ["lotName"], message: "Captura el lote" });
    if (line.tracking === "serial") {
      const serials = splitSerials(line.serialsText);
      if (!serials.length) ctx.addIssue({ code: "custom", path: ["serialsText"], message: "Captura los números de serie" });
      if (new Set(serials.map((serial) => serial.toLowerCase())).size !== serials.length) {
        ctx.addIssue({ code: "custom", path: ["serialsText"], message: "Hay números de serie repetidos" });
      }
    } else if (line.quantity === null) {
      ctx.addIssue({ code: "custom", path: ["quantity"], message: "Indica la cantidad" });
    } else if (Number(line.quantity.toFixed(line.decimals)) !== line.quantity) {
      ctx.addIssue({ code: "custom", path: ["quantity"], message: line.decimals ? `Máximo ${line.decimals} decimales` : "Solo enteros" });
    }
  });

export const inventoryDocumentSchema = z
  .object({
    warehouseId: z.string().min(1, "Elige el almacén"),
    // Traspaso: almacén destino; requiredDest = pide la ubicación destino (misma sucursal o al recibir; no se manda)
    destWarehouseId: z.string(),
    requiredDest: z.boolean(),
    date: z.string().min(1, "Indica la fecha"),
    notes: z.string().trim().max(500, "Máximo 500 caracteres"),
    // Consumo interno: motivo (obligatorio al pedir la autorización)
    reason: z.string().trim().max(300, "Máximo 300 caracteres"),
    // Carga inicial (entra, costo obligatorio), consumo interno (sale) o ajuste (según el renglón); no se manda
    mode: z.enum(["entry", "exit", "byDirection"]),
    isTransfer: z.boolean(),
    // Del almacén elegido: pide ubicación y costo (no se mandan)
    usesLocations: z.boolean(),
    valued: z.boolean(),
    lines: z.array(lineSchema).min(1, "Agrega al menos un renglón").max(2000, "Máximo 2000 renglones"),
  })
  .superRefine((values, ctx) => {
    if (values.isTransfer && !values.destWarehouseId) ctx.addIssue({ code: "custom", path: ["destWarehouseId"], message: "Elige el almacén destino" });
    // El mismo almacén solo para reacomodar entre ubicaciones (y cada renglón a otra ubicación)
    const relocation = values.isTransfer && !!values.destWarehouseId && values.destWarehouseId === values.warehouseId;
    if (relocation && !values.usesLocations) {
      ctx.addIssue({ code: "custom", path: ["destWarehouseId"], message: "El destino debe ser otro almacén (el mismo solo si controla ubicaciones)" });
    }
    if (relocation) {
      values.lines.forEach((line, index) => {
        if (line.locationId && line.destLocationId === line.locationId) {
          ctx.addIssue({ code: "custom", path: ["lines", index, "destLocationId"], message: "Debe ser otra ubicación" });
        }
      });
    }
    values.lines.forEach((line, index) => {
      const entry = lineEntry(values.mode, line.direction);
      if (values.requiredDest && !line.destLocationId) ctx.addIssue({ code: "custom", path: ["lines", index, "destLocationId"], message: "Elige la ubicación destino" });
      if (values.mode === "byDirection" && !line.direction) ctx.addIssue({ code: "custom", path: ["lines", index, "direction"], message: "Sobrante o faltante" });
      if (values.usesLocations && !line.locationId) ctx.addIssue({ code: "custom", path: ["lines", index, "locationId"], message: "Elige la ubicación" });
      if (values.mode === "entry" && values.valued && line.unitCost === null) ctx.addIssue({ code: "custom", path: ["lines", index, "unitCost"], message: "Captura el costo" });
      if (entry && line.tracking === "lot" && line.expiryTracking && !line.expiryDate) {
        ctx.addIssue({ code: "custom", path: ["lines", index, "expiryDate"], message: "Captura la caducidad" });
      }
    });
  });

/** ¿El renglón entra? (carga inicial siempre; ajuste si es sobrante) */
export const lineEntry = (mode: "entry" | "exit" | "byDirection", direction: "in" | "out" | null | undefined) =>
  mode === "entry" || (mode === "byDirection" && direction === "in");
export const documentMode = (type: InventoryDocumentType) => (type === "initial" || type === "purchase_receipt" ? "entry" : type === "adjustment" ? "byDirection" : "exit");

export type InventoryDocumentSchemaInput = z.input<typeof inventoryDocumentSchema>;
export type InventoryDocumentSchemaType = z.output<typeof inventoryDocumentSchema>;
export type InventoryLineValues = InventoryDocumentSchemaInput["lines"][number];

export const newLine = (): InventoryLineValues => ({
  id: "",
  direction: null,
  productId: "",
  productLabel: "",
  productSku: "",
  productName: "",
  tracking: "none" as ProductTracking,
  expiryTracking: false,
  uom: null,
  decimals: 0,
  locationId: null,
  lotName: "",
  expiryDate: null,
  serialsText: "",
  quantity: null,
  unitCost: null,
  destLocationId: null,
});

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

export const toInventoryDocumentValues = (
  document: IInventoryDocument | undefined,
  warehouse: { usesLocations: boolean; valued: boolean } | null,
  type: InventoryDocumentType = "initial",
): InventoryDocumentSchemaInput => ({
  warehouseId: document?.warehouseId ?? "",
  destWarehouseId: document?.destWarehouseId ?? "",
  requiredDest: false,
  isTransfer: (document?.type ?? type) === "transfer",
  date: document?.date ?? today(),
  notes: document?.notes ?? "",
  reason: document?.reason ?? "",
  mode: documentMode(document?.type ?? type),
  usesLocations: warehouse?.usesLocations ?? false,
  valued: warehouse?.valued ?? true,
  lines: (document?.lines ?? []).map((line) => ({
    id: line.id,
    direction: line.direction ?? null,
    productId: line.productId,
    productLabel: line.product ? `${line.product.sku ? `${line.product.sku} · ` : ""}${line.product.name}` : line.productId,
    productSku: line.product?.sku ?? "",
    productName: line.product?.name ?? line.productId,
    tracking: line.product?.tracking ?? "none",
    expiryTracking: line.product?.expiryTracking ?? false,
    uom: line.product?.uom ?? null,
    decimals: line.product?.decimals ?? 0,
    locationId: line.locationId,
    lotName: line.lotName ?? "",
    expiryDate: line.expiryDate,
    serialsText: line.serials.join("\n"),
    quantity: line.quantity,
    // Aplicado: el costo con el que se aplicó (solo se muestra; un aplicado ya no se guarda)
    unitCost: line.postedUnitCost ?? line.unitCost,
    destLocationId: line.destLocationId,
  })),
});

export const toInventoryDocumentInput = (values: InventoryDocumentSchemaType): InventoryDocumentInput => ({
  warehouseId: values.warehouseId,
  destWarehouseId: values.isTransfer ? values.destWarehouseId || null : null,
  date: values.date,
  notes: values.notes || null,
  reason: values.reason || null,
  lines: values.lines.map((line) => {
    const serials = line.tracking === "serial" ? splitSerials(line.serialsText) : [];
    const entry = lineEntry(values.mode, line.direction);
    return {
      ...(line.id ? { id: line.id } : {}),
      direction: values.mode === "byDirection" ? line.direction : null,
      productId: line.productId,
      locationId: values.usesLocations ? line.locationId : null,
      lotName: line.tracking === "lot" ? line.lotName : null,
      expiryDate: entry && line.tracking === "lot" && line.expiryTracking ? line.expiryDate : null,
      serials,
      quantity: line.tracking === "serial" ? serials.length : (line.quantity ?? 0),
      unitCost: entry ? line.unitCost : null,
      destLocationId: values.isTransfer ? line.destLocationId : null,
    };
  }),
});
