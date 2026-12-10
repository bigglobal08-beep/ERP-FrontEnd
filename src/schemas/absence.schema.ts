import { z } from "zod";
import { isBusinessDate } from "./employee-settings.schema";

// Mismas reglas que el validador del back (absences.validator.ts)

export const absenceReasonSchema = z.object({
  reason: z.string().trim().min(3, "Motivo: mínimo 3 caracteres").max(250, "Motivo: máximo 250 caracteres"),
});
export type AbsenceReasonSchemaType = z.output<typeof absenceReasonSchema>;

/** Día a procesar: el rango (de ayer a hace 62 días) lo limita el selector y lo valida el back. */
export const runDaySchema = z.object({
  date: z.string({ error: "Elige el día" }).refine(isBusinessDate, "Elige el día"),
});
export type RunDaySchemaInput = z.input<typeof runDaySchema>;
export type RunDaySchemaType = z.output<typeof runDaySchema>;
