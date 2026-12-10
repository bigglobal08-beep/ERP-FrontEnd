import { z } from "zod";
import type { DocTypeInput, IDocType } from "@/lib/adminEmployees/records";
import { isBusinessDate } from "./employee-settings.schema";

// Mismas reglas que el validador del back (employee-record.validator.ts)

const notes = z.string().trim().max(250, "Notas: máximo 250 caracteres");

// ---- Tipos de documento ----

export const docTypeSchema = z.object({
  name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(80, "Máximo 80 caracteres"),
  description: z.string().trim().max(250, "Máximo 250 caracteres"),
  expires: z.boolean(),
  active: z.boolean(),
});

export type DocTypeSchemaInput = z.input<typeof docTypeSchema>;
export type DocTypeSchemaType = z.output<typeof docTypeSchema>;

export const toDocTypeValues = (type?: IDocType | null): DocTypeSchemaInput => ({
  name: type?.name ?? "",
  description: type?.description ?? "",
  expires: type?.expires ?? false,
  active: type?.active ?? true,
});

export const toDocTypeInput = (values: DocTypeSchemaType): DocTypeInput => ({
  ...values,
  description: values.description || null,
});

// ---- Documentos del expediente ----

// Vacía = sin fecha (el back la acepta en null; el estado queda "Falta fecha de vencimiento")
const expiresAt = z
  .string()
  .nullable()
  .refine((value) => !value || isBusinessDate(value), "Fecha no válida");

export const addEmployeeDocSchema = z.object({
  typeId: z.string({ error: "Elige el tipo de documento" }).min(1, "Elige el tipo de documento"),
  expiresAt,
  notes,
});
export type AddEmployeeDocSchemaInput = z.input<typeof addEmployeeDocSchema>;
export type AddEmployeeDocSchemaType = z.output<typeof addEmployeeDocSchema>;

export const editEmployeeDocSchema = z.object({ expiresAt, notes });
export type EditEmployeeDocSchemaInput = z.input<typeof editEmployeeDocSchema>;
export type EditEmployeeDocSchemaType = z.output<typeof editEmployeeDocSchema>;
