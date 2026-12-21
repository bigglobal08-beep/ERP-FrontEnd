import { z } from "zod";
import { ROLL_CALL_NOTES_MAX, ROLL_CALL_TYPES, VISITOR_NAME_MAX, VISITOR_REASON_MAX } from "@/lib/adminEmployees/visitors";

// Mismas reglas que el back (visitors.validator.ts): mínimo 2 caracteres
const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Escribe ${label}`)
    .min(2, `Escribe ${label} (mínimo 2 caracteres)`)
    .max(max, `Máximo ${max} caracteres`);

// La firma vive en el lienzo; el formulario solo sabe si ya hay trazo (se genera el PNG al guardar)
const signed = z.boolean().refine((value) => value, "Falta la firma del visitante");

export const visitorEntrySchema = z.object({
  name: text("el nombre del visitante", VISITOR_NAME_MAX),
  company: text("la empresa de donde viene", VISITOR_NAME_MAX),
  reason: text("el motivo de la visita", VISITOR_REASON_MAX),
  hostEmployeeId: z.string().nullable(),
  signed,
});
export type VisitorEntrySchemaInput = z.input<typeof visitorEntrySchema>;
export type VisitorEntrySchemaType = z.output<typeof visitorEntrySchema>;
export const defaultVisitorEntry: VisitorEntrySchemaInput = {
  name: "",
  company: "",
  reason: "",
  hostEmployeeId: null,
  signed: false,
};

export const visitorExitSchema = z.object({ signed });
export type VisitorExitSchemaInput = z.input<typeof visitorExitSchema>;

// ---- Pase de lista de emergencia ----

const notes = z.string().trim().max(ROLL_CALL_NOTES_MAX, `Máximo ${ROLL_CALL_NOTES_MAX} caracteres`);

export const startRollCallSchema = z.object({ type: z.enum(ROLL_CALL_TYPES), notes });
export type StartRollCallSchemaInput = z.input<typeof startRollCallSchema>;
export type StartRollCallSchemaType = z.output<typeof startRollCallSchema>;

export const closeRollCallSchema = z.object({ notes });
export type CloseRollCallSchemaInput = z.input<typeof closeRollCallSchema>;
export type CloseRollCallSchemaType = z.output<typeof closeRollCallSchema>;

/** Un empleado (selector) o alguien escrito a mano con una nota (ej. contratista). */
export const addRollCallPersonSchema = z
  .object({
    mode: z.enum(["employee", "other"]),
    employeeId: z.string().nullable(),
    name: z.string().trim().max(VISITOR_NAME_MAX, `Máximo ${VISITOR_NAME_MAX} caracteres`),
    note: z.string().trim().max(120, "Máximo 120 caracteres"),
    checked: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.mode === "employee" && !values.employeeId) {
      ctx.addIssue({ code: "custom", path: ["employeeId"], message: "Elige al empleado" });
    }
    if (values.mode === "other" && values.name.length < 2) {
      ctx.addIssue({ code: "custom", path: ["name"], message: "Escribe el nombre (mínimo 2 caracteres)" });
    }
  });
export type AddRollCallPersonSchemaInput = z.input<typeof addRollCallPersonSchema>;
export type AddRollCallPersonSchemaType = z.output<typeof addRollCallPersonSchema>;
export const defaultRollCallPerson: AddRollCallPersonSchemaInput = {
  mode: "employee",
  employeeId: null,
  name: "",
  note: "",
  checked: true,
};
