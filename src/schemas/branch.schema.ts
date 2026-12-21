import { z } from "zod";
import type { BranchInput, IBranch, WeekDay } from "@/lib/branches/interface";
import { addressSchema, toAddressValues } from "./address.schema";

const WEEK: WeekDay[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DEFAULT_SCHEDULE = WEEK.map((day) =>
  day === "sun"
    ? { day, closed: true, open: "", close: "" }
    : { day, closed: false, open: "09:00", close: day === "sat" ? "14:00" : "18:00" },
);

const scheduleDay = z
  .object({ day: z.enum(WEEK), closed: z.boolean(), open: z.string(), close: z.string() })
  .superRefine((value, ctx) => {
    if (value.closed) return;
    if (!value.open) ctx.addIssue({ code: "custom", path: ["open"], message: "Hora de apertura" });
    if (!value.close) ctx.addIssue({ code: "custom", path: ["close"], message: "Hora de cierre" });
    if (value.open && value.close && value.close <= value.open) {
      ctx.addIssue({ code: "custom", path: ["close"], message: "Cierra después de abrir" });
    }
  });

// Mismas reglas que el validador del back (branches.validator.ts)
/** Opción "La de la empresa" del select de zona horaria (el <select> ya usa "" para su texto de relleno). */
export const COMPANY_TIMEZONE = "company";

export const branchSchema = z
  .object({
    name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(80, "Máximo 80 caracteres"),
    code: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase())
      .pipe(z.string().regex(/^[A-Z0-9]{2,6}$/, "De 2 a 6 letras o números, sin espacios (ej. GDL)")),
    address: addressSchema,
    phone: z.string().trim().max(30, "Máximo 30 caracteres"),
    email: z
      .string()
      .trim()
      .refine((v) => v === "" || z.email().safeParse(v).success, "Ingresa un correo válido"),
    responsibleUserId: z.string().nullable(),
    schedule: z.array(scheduleDay),
    // Vacío = el CP de la dirección
    expeditionZipCode: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{5}$/.test(v), "El código postal debe tener 5 dígitos"),
    // COMPANY_TIMEZONE = la de la empresa (se manda null)
    timezone: z.string(),
    role: z.enum(["store", "dc", "mixed"]),
    supplyMode: z.enum(["purchase", "branch", "mixed"]),
    supplyBranchId: z.string().nullable(),
    isMain: z.boolean(),
    active: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.supplyMode !== "purchase" && !value.supplyBranchId) {
      ctx.addIssue({ code: "custom", path: ["supplyBranchId"], message: "Elige de qué sucursal se surte" });
    }
    if (value.isMain && !value.active) {
      ctx.addIssue({ code: "custom", path: ["active"], message: "La Matriz debe estar activa" });
    }
  });

export type BranchSchemaInput = z.input<typeof branchSchema>;
export type BranchSchemaType = z.output<typeof branchSchema>;

export const toBranchValues = (branch?: IBranch): BranchSchemaInput => ({
  name: branch?.name ?? "",
  code: branch?.code ?? "",
  address: toAddressValues(branch?.address),
  phone: branch?.phone ?? "",
  email: branch?.email ?? "",
  responsibleUserId: branch?.responsibleUserId ?? null,
  schedule: branch
    ? branch.schedule.map((day) => ({ day: day.day, closed: day.closed, open: day.open ?? "", close: day.close ?? "" }))
    : DEFAULT_SCHEDULE,
  expeditionZipCode: branch?.expeditionZipCode ?? "",
  timezone: branch?.timezone || COMPANY_TIMEZONE,
  role: branch?.role ?? "store",
  supplyMode: branch?.supplyMode ?? "purchase",
  supplyBranchId: branch?.supplyBranchId ?? null,
  isMain: branch?.isMain ?? false,
  active: branch?.active ?? true,
});

export const toBranchInput = (values: BranchSchemaType): BranchInput => ({
  ...values,
  address: { ...values.address, interiorNumber: values.address.interiorNumber || null },
  schedule: values.schedule.map((day) =>
    day.closed ? { day: day.day, closed: true, open: null, close: null } : { day: day.day, closed: false, open: day.open, close: day.close },
  ),
  supplyBranchId: values.supplyMode === "purchase" ? null : values.supplyBranchId,
  timezone: values.timezone && values.timezone !== COMPANY_TIMEZONE ? values.timezone : null,
});
