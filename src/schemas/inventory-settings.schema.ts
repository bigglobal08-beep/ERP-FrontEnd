import { z } from "zod";
import type { IInventorySettings, InventorySettingsInput } from "@/lib/inventory/interface";

// Mismas reglas que el validador del back (inventory-settings.validator.ts)
export const inventorySettingsSchema = z.object({
  reservationPolicy: z.enum(["on_confirm", "on_delivery"]),
  initialLoadMethods: z.array(z.enum(["excel", "manual", "count"])).min(1, "Deja al menos una forma de carga inicial"),
  negativeStockApproverIds: z.array(z.string()).max(20, "Máximo 20 usuarios"),
  adjustmentApproverIds: z.array(z.string()).max(20, "Máximo 20 usuarios"),
  expiryAlertDays: z.number("Indica los días").int("Días enteros").min(0, "No puede ser negativo").max(365, "Máximo 365 días"),
  stockKeeperPositionIds: z.array(z.string()).max(50, "Máximo 50 puestos"),
  stockKeeperUserPositions: z.array(z.string()).max(50, "Máximo 50 puestos"),
  shortageDefault: z.enum(["backorder", "close"]),
  allowCloseShortage: z.boolean(),
  allowCloseReceiptShortage: z.boolean(),
});

export type InventorySettingsSchemaInput = z.input<typeof inventorySettingsSchema>;
export type InventorySettingsSchemaType = z.output<typeof inventorySettingsSchema>;

export const toInventorySettingsValues = (settings: IInventorySettings): InventorySettingsSchemaInput => ({
  reservationPolicy: settings.reservationPolicy,
  initialLoadMethods: settings.initialLoadMethods ?? ["excel", "manual", "count"],
  negativeStockApproverIds: settings.negativeStockApproverIds ?? [],
  adjustmentApproverIds: settings.adjustmentApproverIds ?? [],
  expiryAlertDays: settings.expiryAlertDays,
  stockKeeperPositionIds: settings.stockKeeperPositionIds ?? [],
  stockKeeperUserPositions: settings.stockKeeperUserPositions ?? [],
  shortageDefault: settings.shortageDefault ?? "backorder",
  allowCloseShortage: settings.allowCloseShortage ?? false,
  allowCloseReceiptShortage: settings.allowCloseReceiptShortage ?? false,
});

export const toInventorySettingsInput = (values: InventorySettingsSchemaType): InventorySettingsInput => ({ ...values });
