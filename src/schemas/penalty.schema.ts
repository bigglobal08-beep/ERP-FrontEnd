import { z } from "zod";

// Mismas reglas que penalties.validator del back. Que los días le toquen al empleado, que no estén en otra
// penalización y los topes de la configuración los revisa el back (400 en days o 409)

/**
 * Crear: faltas o retardos (según el tipo), días de castigo, motivo y observaciones. days: cuántos días de castigo
 * pide la configuración y required: cuántos retardos exactos (null si no se sabe; lo revisa el back).
 */
export const penaltySchema = (days: number | null, required: number | null) =>
  z
    .object({
      type: z.enum(["absences", "lates"]),
      absenceIds: z.array(z.string()).max(31, "Máximo 31 faltas"),
      lateDates: z.array(z.string()).max(31, "Máximo 31 retardos"),
      days: z
        .array(z.string())
        .min(1, "Elige los días de castigo")
        .max(30, "Máximo 30 días")
        .refine((list) => days == null || list.length === days, `Elige exactamente ${days} ${days === 1 ? "día" : "días"} de castigo`),
      reason: z.string().trim().max(500, "Motivo: máximo 500 caracteres"),
      notes: z.string().trim().max(1000, "Observaciones: máximo 1000 caracteres"),
    })
    .superRefine((data, ctx) => {
      if (data.type === "absences" && !data.absenceIds.length) {
        ctx.addIssue({ code: "custom", path: ["absenceIds"], message: "Elige al menos una falta" });
      }
      if (data.type === "lates") {
        if (!data.lateDates.length) ctx.addIssue({ code: "custom", path: ["lateDates"], message: "Elige los retardos" });
        else if (required != null && data.lateDates.length !== required) {
          ctx.addIssue({ code: "custom", path: ["lateDates"], message: `Elige exactamente ${required} ${required === 1 ? "retardo" : "retardos"}` });
        }
      }
    });
export type PenaltySchemaInput = z.input<ReturnType<typeof penaltySchema>>;
export type PenaltySchemaType = z.output<ReturnType<typeof penaltySchema>>;
