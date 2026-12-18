import { z } from "zod";

// Mismas reglas que absence-acts.validator del back. El número exacto de testigos sale de Configuración → Actas
// (witnesses); si no se pudo leer, lo revisa solo el back

const text = (label: string, max: number) => z.string().trim().max(max, `${label}: máximo ${max} caracteres`);

const witnessIds = (witnesses: number | null) =>
  z
    .array(z.string())
    .min(1, "Elige a los testigos")
    .max(10, "Máximo 10 testigos")
    .refine((ids) => witnesses == null || ids.length === witnesses, `Elige exactamente ${witnesses} testigos`);

const statementFields = {
  noticeText: text("Aviso", 2000),
  workerStatement: text("Manifestación", 4000),
  workerDeclinedStatement: z.boolean(),
};

/** Levantar: falta, testigos, aviso y manifestación (centro de trabajo y horario los precarga el back). */
export const raiseActSchema = (witnesses: number | null) =>
  z.object({
    absenceId: z.string({ error: "Elige la falta" }).min(1, "Elige la falta"),
    witnessIds: witnessIds(witnesses),
    fields: z.object(statementFields),
  });
export type RaiseActSchemaInput = z.input<ReturnType<typeof raiseActSchema>>;
export type RaiseActSchemaType = z.output<ReturnType<typeof raiseActSchema>>;

/** Editar (solo mientras nadie firma): los 5 datos y los testigos. */
export const editActSchema = (witnesses: number | null) =>
  z.object({
    witnessIds: witnessIds(witnesses),
    fields: z.object({ workplace: text("Centro de trabajo", 300), schedule: text("Horario", 200), ...statementFields }),
  });
export type EditActSchemaInput = z.input<ReturnType<typeof editActSchema>>;
export type EditActSchemaType = z.output<ReturnType<typeof editActSchema>>;

/** Firmar aquí (sesión de RH): quién firma (líder o RH con varios candidatos) y su NIP o contraseña. */
export const signHereSchema = z.object({
  signerId: z.string(),
  secret: z.string().min(1, "Escribe el NIP o la contraseña de quien firma").max(128, "Máximo 128 caracteres"),
});
export type SignHereSchemaType = z.output<typeof signHereSchema>;

/** Determinar: justificada pide el comprobante; notas opcionales. */
export const determineActSchema = z
  .object({
    result: z.enum(["justified", "unjustified"], { error: "Elige el resultado" }),
    proof: text("Comprobante", 200),
    notes: text("Notas", 1000),
  })
  .refine((data) => data.result !== "justified" || data.proof.length > 0, { path: ["proof"], message: "Escribe el comprobante presentado" });
export type DetermineActSchemaInput = z.input<typeof determineActSchema>;
export type DetermineActSchemaType = z.output<typeof determineActSchema>;
