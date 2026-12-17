import { z } from "zod";
import { isHalfHour, OVERTIME_MAX_HOURS, OVERTIME_MIN_HOURS } from "@/lib/adminEmployees/overtime";
import { isBusinessDate } from "./employee-settings.schema";

// Mismas reglas que overtime.validator del back. El rango de fechas (62 días atrás, 31 adelante) lo revisa el back

// "me" = son mías (va como employeeId null)
export const OWN_OVERTIME = "me";

/** Capturar horas extras: de quién, fecha, horas (de 0.5 a 16, en medias horas) y motivo. */
export const overtimeRequestSchema = z.object({
  employeeId: z.string({ error: "Elige de quién son" }).min(1, "Elige de quién son"),
  date: z.string({ error: "Elige la fecha" }).refine(isBusinessDate, "Elige la fecha"),
  hours: z
    .number({ error: "Escribe las horas" })
    .min(OVERTIME_MIN_HOURS, `Mínimo ${OVERTIME_MIN_HOURS} horas`)
    .max(OVERTIME_MAX_HOURS, `Máximo ${OVERTIME_MAX_HOURS} horas`)
    .refine(isHalfHour, "Las horas van en múltiplos de media hora (ej. 1.5)"),
  reason: z.string().trim().min(3, "Motivo: mínimo 3 caracteres").max(250, "Motivo: máximo 250 caracteres"),
});
export type OvertimeRequestSchemaInput = z.input<typeof overtimeRequestSchema>;
export type OvertimeRequestSchemaType = z.output<typeof overtimeRequestSchema>;

const halfHours = (label: string) =>
  z
    .number({ error: `Escribe las ${label}` })
    .min(0, `Las ${label} no pueden ser negativas`)
    .refine(isHalfHour, "En múltiplos de media hora (ej. 1.5)");

/**
 * Validar como RH: dobles + triples mayor que 0 y sin pasar del tope (lo menor entre lo capturado y lo que registró el
 * checador fuera del horario). El tope cambia por registro, por eso el esquema se arma con él.
 */
export const overtimeValidationSchema = (max: number) =>
  z
    .object({ doubleHours: halfHours("horas dobles"), tripleHours: halfHours("horas triples") })
    .superRefine((data, ctx) => {
      const total = data.doubleHours + data.tripleHours;
      if (total <= 0) ctx.addIssue({ code: "custom", path: ["tripleHours"], message: "Dobles + triples debe ser mayor que 0" });
      else if (total > max) ctx.addIssue({ code: "custom", path: ["tripleHours"], message: `Dobles + triples no puede pasar de ${max} h` });
    });
export type OvertimeValidationSchemaType = z.output<ReturnType<typeof overtimeValidationSchema>>;
