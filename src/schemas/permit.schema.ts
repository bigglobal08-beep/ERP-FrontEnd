import { z } from "zod";
import { PERMIT_MAX_DAYS } from "@/lib/adminEmployees/permits";
import { isBusinessDate } from "./employee-settings.schema";

// Mismas reglas que el validador y helpers/permits.ts del back. Los topes de 62 días atrás y un año adelante los
// limita el calendario y los valida el back

const reason = () => z.string().trim().min(3, "Motivo: mínimo 3 caracteres").max(250, "Motivo: máximo 250 caracteres");
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export const permitRequestSchema = z
  .object({
    typeId: z.string({ error: "Elige el tipo" }).min(1, "Elige el tipo"),
    mode: z.enum(["days", "hours"]),
    startDate: z.string({ error: "Elige la fecha" }).refine(isBusinessDate, "Elige la fecha"),
    endDate: z.string().nullable(),
    startTime: z.string(),
    endTime: z.string(),
    returnDate: z.string({ error: "Elige la fecha de regreso" }).refine(isBusinessDate, "Elige la fecha de regreso"),
    reason: reason(),
  })
  .superRefine((data, ctx) => {
    if (data.mode === "hours") {
      if (!TIME.test(data.startTime)) ctx.addIssue({ code: "custom", path: ["startTime"], message: "Escribe la hora de inicio" });
      if (!TIME.test(data.endTime)) ctx.addIssue({ code: "custom", path: ["endTime"], message: "Escribe la hora de fin" });
      else if (TIME.test(data.startTime) && toMinutes(data.endTime) <= toMinutes(data.startTime)) {
        ctx.addIssue({ code: "custom", path: ["endTime"], message: "La hora de fin debe ser después de la de inicio" });
      }
      if (data.returnDate < data.startDate) {
        ctx.addIssue({ code: "custom", path: ["returnDate"], message: "La fecha de regreso debe ser el mismo día del permiso o después" });
      }
      return;
    }
    if (!data.endDate || !isBusinessDate(data.endDate)) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "Elige el último día" });
      return;
    }
    if (data.endDate < data.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "El último día debe ser igual o posterior al primero" });
    } else if (daysBetween(data.startDate, data.endDate) + 1 > PERMIT_MAX_DAYS) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: `Un permiso por días puede ser de hasta ${PERMIT_MAX_DAYS} días` });
    }
    if (data.returnDate <= data.endDate) {
      ctx.addIssue({ code: "custom", path: ["returnDate"], message: "La fecha de regreso debe ser después del último día del permiso" });
    }
  });
export type PermitRequestSchemaInput = z.input<typeof permitRequestSchema>;
export type PermitRequestSchemaType = z.output<typeof permitRequestSchema>;

/** NIP o contraseña para firmar y, al rechazar, el motivo. */
const secret = () => z.string().min(1, "Escribe tu NIP o contraseña para firmar").max(128, "Máximo 128 caracteres");
// Misma forma en los dos: sin motivo, reason se ignora
export const secretSchema = z.object({ secret: secret(), reason: z.string() });
export const secretWithReasonSchema = z.object({ secret: secret(), reason: reason() });
export type SecretSchemaType = z.output<typeof secretWithReasonSchema>;

/** Eliminar desde el portal: motivo opcional (si se escribe, de 3 a 250). */
export const optionalReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(250, "Motivo: máximo 250 caracteres")
    .refine((value) => !value || value.length >= 3, "Motivo: mínimo 3 caracteres"),
});
/** Eliminar desde la vista de RH: motivo obligatorio. */
export const requiredReasonSchema = z.object({ reason: reason() });
export type ReasonSchemaType = z.output<typeof requiredReasonSchema>;
