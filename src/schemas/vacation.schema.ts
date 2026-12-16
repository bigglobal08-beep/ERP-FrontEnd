import { z } from "zod";
import { ADJUSTMENT_MAX_DAYS } from "@/lib/adminEmployees/vacations";
import { isBusinessDate } from "./employee-settings.schema";

// Mismas reglas que vacations.validator del back. Los días, el saldo y si se puede pedir los dice la vista previa del back

/** Pedir vacaciones: el motivo es opcional (hasta 250). */
export const vacationRequestSchema = z
  .object({
    startDate: z.string({ error: "Elige el primer día" }).refine(isBusinessDate, "Elige el primer día"),
    endDate: z.string({ error: "Elige el último día" }).refine(isBusinessDate, "Elige el último día"),
    reason: z.string().trim().max(250, "Motivo: máximo 250 caracteres"),
  })
  .refine((data) => data.endDate >= data.startDate, {
    path: ["endDate"],
    message: "El último día debe ser igual o posterior al primero",
  });
export type VacationRequestSchemaInput = z.input<typeof vacationRequestSchema>;
export type VacationRequestSchemaType = z.output<typeof vacationRequestSchema>;

/** Ajuste de saldo de RH: aniversario, días (entero de −60 a 60, distinto de 0) y motivo obligatorio. */
export const vacationAdjustmentSchema = z.object({
  periodNumber: z.number({ error: "Elige el aniversario" }).int().min(1, "Elige el aniversario"),
  days: z
    .number({ error: "Escribe los días" })
    .int("Los días deben ser enteros")
    .min(-ADJUSTMENT_MAX_DAYS, `Mínimo -${ADJUSTMENT_MAX_DAYS}`)
    .max(ADJUSTMENT_MAX_DAYS, `Máximo ${ADJUSTMENT_MAX_DAYS}`)
    .refine((days) => days !== 0, "Los días no pueden ser 0: usa positivo para descontar o negativo para regresar días"),
  reason: z.string().trim().min(3, "Motivo: mínimo 3 caracteres").max(250, "Motivo: máximo 250 caracteres"),
});
export type VacationAdjustmentSchemaInput = z.input<typeof vacationAdjustmentSchema>;
export type VacationAdjustmentSchemaType = z.output<typeof vacationAdjustmentSchema>;
