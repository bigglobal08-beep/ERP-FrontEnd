import { z } from "zod";

// Mismas reglas que certificates.validator del back. Que el artículo esté en el catálogo, que los días le toquen al
// empleado y que no estén en otra constancia lo revisa el back (400 en su campo o 409)

const text = (label: string, min: number, max: number) =>
  z.string().trim().min(min, `${label}: mínimo ${min} caracteres`).max(max, `${label}: máximo ${max} caracteres`);

/**
 * Nueva constancia. today: fecha de hoy en la empresa (los hechos no pueden ser futuros). witnesses: testigos exactos
 * que pide la configuración, o null si no lleva firmas.
 */
export const certificateSchema = (today: string, witnesses: number | null) =>
  z
    .object({
      employeeId: z.string({ error: "Elige el empleado" }).min(1, "Elige el empleado"),
      eventDate: z
        .string({ error: "Elige la fecha de los hechos" })
        .min(1, "Elige la fecha de los hechos")
        .refine((date) => date <= today, "La fecha de los hechos no puede ser futura"),
      eventTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Escribe la hora de los hechos"),
      place: text("Lugar", 3, 300),
      facts: text("Hechos", 10, 3000),
      article: z.string().nullable(),
      involvedIds: z.array(z.string()).max(20, "Máximo 20 involucrados"),
      backgroundIds: z.array(z.string()).max(50, "Máximo 50 antecedentes"),
      witnessIds: z.array(z.string()).max(4, "Máximo 4 testigos"),
      sanction: z.object({
        type: z.enum(["none", "discount", "days"]),
        amount: z.number().nullable(),
        discountFrom: z.enum(["bonus", "salary"]).nullable(),
        days: z.array(z.string()).max(30, "Máximo 30 días"),
        paid: z.boolean(),
      }),
      notes: z.string().trim().max(1000, "Observaciones: máximo 1000 caracteres"),
    })
    .superRefine((data, ctx) => {
      if (witnesses != null && data.witnessIds.length !== witnesses) {
        ctx.addIssue({ code: "custom", path: ["witnessIds"], message: `Elige exactamente ${witnesses} ${witnesses === 1 ? "testigo" : "testigos"}` });
      }
      if (data.witnessIds.includes(data.employeeId) || data.involvedIds.includes(data.employeeId)) {
        const path = data.witnessIds.includes(data.employeeId) ? "witnessIds" : "involvedIds";
        ctx.addIssue({ code: "custom", path: [path], message: "No incluyas al empleado de la constancia" });
      }
      const { sanction } = data;
      if (sanction.type === "discount") {
        if (sanction.amount == null || sanction.amount <= 0) {
          ctx.addIssue({ code: "custom", path: ["sanction", "amount"], message: "Escribe el monto del descuento" });
        } else if (sanction.amount > 1_000_000) {
          ctx.addIssue({ code: "custom", path: ["sanction", "amount"], message: "Máximo $1,000,000.00" });
        }
        if (!sanction.discountFrom) ctx.addIssue({ code: "custom", path: ["sanction", "discountFrom"], message: "Elige si se descuenta del bono o del sueldo" });
      }
      if (sanction.type === "days" && !sanction.days.length) {
        ctx.addIssue({ code: "custom", path: ["sanction", "days"], message: "Elige los días de suspensión" });
      }
    });
export type CertificateSchemaInput = z.input<ReturnType<typeof certificateSchema>>;
export type CertificateSchemaType = z.output<ReturnType<typeof certificateSchema>>;
