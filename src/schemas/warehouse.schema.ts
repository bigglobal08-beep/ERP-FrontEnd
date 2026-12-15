import { z } from "zod";
import type { IWarehouse, WarehouseInput } from "@/lib/warehouses/interface";
import { addressSchema, toAddressValues, type IAddress } from "./address.schema";
import { hasAddress, optionalAddress, toAddress } from "./client.schema";

// Mismas reglas que el validador del back (warehouses.validator.ts). Domicilio opcional: vacío = sin domicilio
export const warehouseSchema = z
  .object({
    branchId: z.string("Elige la sucursal").min(1, "Elige la sucursal"),
    name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(80, "Máximo 80 caracteres"),
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,10}[A-Z0-9]$/, "De 2 a 12 letras, números o guiones, sin espacios (ej. GDL-01)")),
    type: z.enum(["general", "supplier_consignment", "customer_consignment", "scrap"], "Elige el uso del almacén"),
    address: optionalAddress,
    responsibleUserId: z.string().nullable(),
    usesLocations: z.boolean(),
    acceptsFromIds: z.array(z.string()).max(200, "Máximo 200 almacenes"),
    salesDefault: z.boolean(),
    active: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.salesDefault && value.type !== "general") ctx.addIssue({ code: "custom", path: ["salesDefault"], message: "Solo un almacén de uso General" });
    if (!hasAddress(value.address)) return;
    const result = addressSchema.safeParse(value.address);
    if (!result.success) result.error.issues.forEach((issue) => ctx.addIssue({ ...issue, path: ["address", ...issue.path] }));
  });

export type WarehouseSchemaInput = z.input<typeof warehouseSchema>;
export type WarehouseSchemaType = z.output<typeof warehouseSchema>;

/** Valores del formulario; un almacén nuevo puede nacer con la sucursal y su domicilio. */
export const toWarehouseValues = (warehouse?: IWarehouse, branch?: { id: string; address: IAddress | null } | null): WarehouseSchemaInput => ({
  branchId: warehouse?.branchId ?? branch?.id ?? "",
  name: warehouse?.name ?? "",
  code: warehouse?.code ?? "",
  type: warehouse && warehouse.type !== "transit" ? warehouse.type : "general",
  address: toAddressValues(warehouse ? warehouse.address : (branch?.address ?? null)),
  responsibleUserId: warehouse?.responsibleUserId ?? null,
  usesLocations: warehouse?.usesLocations ?? false,
  acceptsFromIds: warehouse?.acceptsFromIds ?? [],
  salesDefault: warehouse?.salesDefault ?? false,
  active: warehouse?.active ?? true,
});

export const toWarehouseInput = (values: WarehouseSchemaType): WarehouseInput => ({
  ...values,
  address: hasAddress(values.address) ? toAddress(addressSchema.parse(values.address)) : null,
});
