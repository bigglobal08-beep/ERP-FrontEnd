import { z } from "zod";
import { WAGE_MAX, WAGE_REASON_MAX, WAGE_REASON_MIN } from "@/lib/adminEmployees/wages";

// Mismas reglas que el back (wages.validator.ts): percent de 0.01 a 100; set y amount mayores que 0 y hasta 1,000,000
export const wageChangeSchema = z
  .object({
    mode: z.enum(["set", "percent", "amount"], "Elige cómo cambia el salario"),
    value: z.number("Escribe un número").nullable(),
    reason: z
      .string()
      .trim()
      .min(1, "Escribe el motivo")
      .min(WAGE_REASON_MIN, `Escribe el motivo (mínimo ${WAGE_REASON_MIN} caracteres)`)
      .max(WAGE_REASON_MAX, `Máximo ${WAGE_REASON_MAX} caracteres`),
  })
  .superRefine((values, ctx) => {
    const value = values.value;
    const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["value"], message });
    if (value == null) return issue("Escribe el valor");
    if (value <= 0)
      return issue(values.mode === "percent" ? "El porcentaje debe ser mayor que 0" : "La cantidad debe ser mayor que 0");
    if (values.mode === "percent" && value > 100) return issue("El porcentaje máximo es 100");
    if (values.mode !== "percent" && value > WAGE_MAX) return issue("La cantidad máxima es 1,000,000");
  });

export type WageChangeSchemaInput = z.input<typeof wageChangeSchema>;
export type WageChangeSchemaType = z.output<typeof wageChangeSchema>;
export const defaultWageChange: WageChangeSchemaInput = { mode: "percent", value: null, reason: "" };
