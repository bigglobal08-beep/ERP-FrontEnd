import { z } from "zod";
import type { ILocation, LocationInput } from "@/lib/warehouses/interface";

// Mismas reglas que el validador del back (warehouse-locations.validator.ts)
export const locationSchema = z.object({
  parentId: z.string().nullable(),
  code: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{1,10}$/, "De 1 a 10 letras o números, sin espacios ni guiones (ej. A, 02)")),
  name: z.string().trim().min(1, "Nombre: campo obligatorio").max(80, "Máximo 80 caracteres"),
  barcode: z
    .string()
    .trim()
    .refine((value) => value === "" || /^[A-Za-z0-9._/-]{1,40}$/.test(value), "Hasta 40 letras, números o . _ / - sin espacios"),
  function: z.enum(["storage", "picking", "receiving", "shipping", "quarantine"]),
  condition: z.enum(["none", "humidity", "gas", "flammable", "heavy"]),
  pickSequence: z.number("Debe ser un número").int("Número entero").min(0, "No puede ser negativo").max(999999, "Máximo 999999").nullable(),
  active: z.boolean(),
});

export type LocationSchemaInput = z.input<typeof locationSchema>;
export type LocationSchemaType = z.output<typeof locationSchema>;

/** Valores del diálogo; una nueva puede nacer dentro de otra (parentId). */
export const toLocationValues = (location: ILocation | null, parentId: string | null = null): LocationSchemaInput => ({
  parentId: location ? location.parentId : parentId,
  code: location?.code ?? "",
  name: location?.name ?? "",
  barcode: location?.barcode ?? "",
  function: location?.function ?? "storage",
  condition: location?.condition ?? "none",
  pickSequence: location?.pickSequence ?? null,
  active: location?.active ?? true,
});

export const toLocationInput = (values: LocationSchemaType): LocationInput => ({
  ...values,
  parentId: values.parentId || null,
  barcode: values.barcode || null,
});
