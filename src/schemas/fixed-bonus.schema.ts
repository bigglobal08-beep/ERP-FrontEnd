import { z } from "zod";
import type { FixedBonusAssignmentInput, IFixedBonus } from "@/lib/adminEmployees/benefits";

// Mismas reglas que benefits.validator.ts del back

const money = () =>
  z
    .number({ error: "Captura el monto" })
    .min(0, "No puede ser negativo")
    .max(1_000_000, "Máximo $1,000,000")
    .refine((value) => Math.abs(value * 1000 - Math.round(value * 1000)) < 1e-6, "Máximo 3 decimales");

export const fixedBonusSchema = z.object({
  name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(60, "Máximo 60 caracteres"),
  amount: money(),
  requiresLocation: z.boolean(),
  active: z.boolean(),
});

export type FixedBonusSchemaInput = z.input<typeof fixedBonusSchema>;
export type FixedBonusSchemaType = z.output<typeof fixedBonusSchema>;

export const toFixedBonusValues = (bonus?: IFixedBonus | null): FixedBonusSchemaInput => ({
  name: bonus?.name ?? "",
  amount: bonus?.amount ?? (undefined as unknown as number),
  requiresLocation: bonus?.requiresLocation ?? false,
  active: bonus?.active ?? true,
});

/** Asignados: monto vacío = el del bono; la ubicación es obligatoria si el bono la pide. */
export const fixedBonusAssignmentsSchema = (requiresLocation: boolean) =>
  z
    .object({
      assignments: z
        .array(
          z.object({
            employeeId: z.string({ error: "Elige el empleado" }).min(1, "Elige el empleado"),
            amount: money().nullable(),
            location: z.string().trim().max(80, "Máximo 80 caracteres"),
          }),
        )
        .max(1000, "Máximo 1000 asignados"),
    })
    .superRefine(({ assignments }, ctx) => {
      const seen = new Set<string>();
      assignments.forEach((item, index) => {
        if (item.employeeId && seen.has(item.employeeId)) {
          ctx.addIssue({ code: "custom", path: ["assignments", index, "employeeId"], message: "Este empleado está repetido" });
        }
        seen.add(item.employeeId);
        if (requiresLocation && !item.location) {
          ctx.addIssue({ code: "custom", path: ["assignments", index, "location"], message: "Captura la ubicación" });
        }
      });
    });

export type FixedBonusAssignmentsInput = z.input<ReturnType<typeof fixedBonusAssignmentsSchema>>;
export type FixedBonusAssignmentsType = z.output<ReturnType<typeof fixedBonusAssignmentsSchema>>;

export const toAssignmentValues = (bonus: IFixedBonus): FixedBonusAssignmentsInput => ({
  assignments: bonus.assignments.map((item) => ({
    employeeId: item.employeeId,
    amount: item.amount,
    location: item.location ?? "",
  })),
});

/** Sin ubicación si el bono no la pide; vacío = null. */
export const toAssignmentInput = (values: FixedBonusAssignmentsType, requiresLocation: boolean): FixedBonusAssignmentInput[] =>
  values.assignments.map((item) => ({
    employeeId: item.employeeId,
    amount: item.amount ?? null,
    location: requiresLocation && item.location ? item.location : null,
  }));
