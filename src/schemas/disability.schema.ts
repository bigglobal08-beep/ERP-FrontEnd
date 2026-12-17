import { z } from "zod";
import {
  DISABILITY_CATEGORIES,
  DISABILITY_SHEET_TYPES,
  type DisabilityCategory,
  type DisabilitySheetType,
} from "@/lib/adminEmployees/disabilities";
import { isBusinessDate } from "./employee-settings.schema";

// Mismas reglas que disabilities.validator del back. Encimes, folio repetido y prenómina cerrada los revisa el back (409)

const oneOf = <T extends string>(values: readonly T[], message: string) =>
  z.string({ error: message }).refine((value): value is T => (values as readonly string[]).includes(value), message);

const date = (message: string) => z.string({ error: message }).refine(isBusinessDate, message);

const notes = z.string().trim().max(1000, "Notas: máximo 1000 caracteres");

/** Folio CITT: letras, números y guiones; se guarda en mayúsculas. */
const folio = z
  .string({ error: "Escribe el folio" })
  .trim()
  .toUpperCase()
  .min(3, "Folio: mínimo 3 caracteres")
  .max(30, "Folio: máximo 30 caracteres")
  .regex(/^[A-Z0-9-]+$/, "El folio solo lleva letras, números y guiones");

/** Hoja del IMSS: folio, tipo, del y al (el "Al" no va antes del "Del"). */
export const disabilitySheetSchema = z
  .object({
    folio,
    type: oneOf<DisabilitySheetType>(DISABILITY_SHEET_TYPES, "Elige el tipo"),
    from: date("Elige el primer día"),
    to: date("Elige el último día"),
  })
  .refine((sheet) => sheet.to >= sheet.from, { path: ["to"], message: "El último día no puede ser antes del primero" });
export type DisabilitySheetSchemaInput = z.input<typeof disabilitySheetSchema>;
export type DisabilitySheetSchemaType = z.output<typeof disabilitySheetSchema>;

/** Registrar: empleado, ramo, notas y la primera hoja. */
export const disabilitySchema = z.object({
  employeeId: z.string({ error: "Elige el empleado" }).min(1, "Elige el empleado"),
  category: oneOf<DisabilityCategory>(DISABILITY_CATEGORIES, "Elige el ramo"),
  notes,
  sheet: disabilitySheetSchema,
});
export type DisabilitySchemaInput = z.input<typeof disabilitySchema>;
export type DisabilitySchemaType = z.output<typeof disabilitySchema>;

/** Editar el encabezado: ramo y notas. */
export const disabilityHeaderSchema = z.object({
  category: oneOf<DisabilityCategory>(DISABILITY_CATEGORIES, "Elige el ramo"),
  notes,
});
export type DisabilityHeaderSchemaInput = z.input<typeof disabilityHeaderSchema>;
export type DisabilityHeaderSchemaType = z.output<typeof disabilityHeaderSchema>;

/** Alta: día en que regresa a trabajar y notas. */
export const disabilityDischargeSchema = z.object({
  date: date("Elige el día en que regresa"),
  notes,
});
export type DisabilityDischargeSchemaInput = z.input<typeof disabilityDischargeSchema>;
export type DisabilityDischargeSchemaType = z.output<typeof disabilityDischargeSchema>;
