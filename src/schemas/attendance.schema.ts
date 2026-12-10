import { z } from "zod";
import type { CheckerInput, IChecker } from "@/lib/adminEmployees/attendance";
import { isBusinessDate } from "./employee-settings.schema";

// Mismas reglas que el validador del back (attendance.validator.ts)

const reason = (label: string) =>
  z.string().trim().min(3, `${label}: mínimo 3 caracteres`).max(250, `${label}: máximo 250 caracteres`);

// ---- Checadores ----

export const checkerSchema = z.object({
  name: z.string().trim().min(2, "Nombre: mínimo 2 caracteres").max(80, "Nombre: máximo 80 caracteres"),
  description: z.string().trim().max(250, "Descripción: máximo 250 caracteres"),
  branchId: z.string().nullable(),
  // Por ahora solo NIP: va marcado y deshabilitado
  nip: z.boolean(),
});

export type CheckerSchemaInput = z.input<typeof checkerSchema>;
export type CheckerSchemaType = z.output<typeof checkerSchema>;

export const toCheckerValues = (checker?: IChecker | null): CheckerSchemaInput => ({
  name: checker?.name ?? "",
  description: checker?.description ?? "",
  branchId: checker?.branchId ?? null,
  nip: true,
});

export const toCheckerInput = (values: CheckerSchemaType): CheckerInput => ({
  name: values.name,
  description: values.description || null,
  branchId: values.branchId || null,
  methods: ["nip"],
});

// ---- Checadas ----

export const manualCheckSchema = z.object({
  employeeId: z.string({ error: "Elige el empleado" }).min(1, "Elige el empleado"),
  date: z.string({ error: "Captura la fecha" }).refine(isBusinessDate, "Captura la fecha"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Captura la hora"),
  reason: reason("Motivo"),
});

export type ManualCheckSchemaInput = z.input<typeof manualCheckSchema>;
export type ManualCheckSchemaType = z.output<typeof manualCheckSchema>;

export const reasonSchema = z.object({ reason: reason("Motivo") });
export type ReasonSchemaType = z.output<typeof reasonSchema>;

/** Validar una checada sin conexión: notas opcionales. */
export const approveSchema = z.object({ notes: z.string().trim().max(250, "Notas: máximo 250 caracteres") });
export type ApproveSchemaType = z.output<typeof approveSchema>;

/** Rechazarla: el motivo es obligatorio (el back lo recibe en notes). */
export const rejectSchema = z.object({ notes: reason("Motivo") });

// ---- Tablet ----

/** XXXX-XXXX: se aceptan minúsculas, espacios y sin guion (el back hace lo mismo). */
export const normalizeActivationCode = (value: string) => {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
};

export const activationSchema = z.object({
  code: z
    .string()
    .trim()
    .refine((value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").length === 8, "El código es de 8 caracteres"),
  label: z.string().trim().max(80, "Nombre: máximo 80 caracteres"),
});

export type ActivationSchemaType = z.output<typeof activationSchema>;
