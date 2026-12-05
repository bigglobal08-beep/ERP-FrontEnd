import { z } from "zod";
import type { IUom, UomInput } from "@/lib/uoms/interface";

// Mismas reglas que el validador del back (uoms.validator.ts)
export const uomSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(40, "El nombre admite máximo 40 caracteres"),
  abbreviation: z.string().trim().min(1, "La abreviatura es obligatoria").max(10, "La abreviatura admite máximo 10 caracteres"),
  category: z.enum(["unit", "weight", "length", "volume", "time", "packaging"], "Elige la categoría"),
  // null = sin conversión con las demás de su categoría
  factor: z.number().positive("El factor debe ser mayor que 0").nullable(),
  satUnitKey: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{1,3}$/, "La clave del SAT son de 1 a 3 letras o números (ej. H87, KGM, XBX)")
    .transform((value) => value.toUpperCase()),
  decimals: z.number("Indica los decimales").int().min(0, "Mínimo 0").max(6, "Máximo 6 decimales"),
  active: z.boolean(),
});

export type UomSchemaInput = z.input<typeof uomSchema>;
export type UomSchemaType = z.output<typeof uomSchema>;

export const toUomValues = (uom?: IUom): UomSchemaInput => ({
  name: uom?.name ?? "",
  abbreviation: uom?.abbreviation ?? "",
  category: uom?.category ?? "unit",
  factor: uom ? uom.factor : 1,
  satUnitKey: uom?.satUnitKey ?? "",
  decimals: uom?.decimals ?? 0,
  active: uom?.active ?? true,
});

// En empaques no se manda factor: su contenido se define en cada producto
export const toUomInput = (values: UomSchemaType): UomInput => ({
  ...values,
  factor: values.category === "packaging" ? null : values.factor,
});
