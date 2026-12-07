import { z } from "zod";
import type { ITax, TaxInput } from "@/lib/taxes/interface";

// La tasa se captura en porcentaje (16) y se guarda de 0 a 1 (0.16); la cuota, en pesos por unidad.
// Mismas reglas que el back (helpers/taxes.ts)
export const taxSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio").max(40, "El nombre admite máximo 40 caracteres"),
    satTax: z.enum(["001", "002", "003"], "Elige el impuesto del SAT"),
    kind: z.enum(["transfer", "withholding"], "Elige el tipo"),
    factorType: z.enum(["Tasa", "Cuota", "Exento"], "Elige el tipo de factor"),
    amount: z.number("Indica la tasa o cuota").min(0, "No puede ser negativa").nullable(),
    active: z.boolean(),
  })
  .superRefine((values, ctx) => {
    const issue = (message: string, path = "amount") => ctx.addIssue({ code: "custom", message, path: [path] });
    if (values.satTax === "001" && values.kind !== "withholding") issue("El ISR solo se usa como retención", "kind");
    if (values.factorType === "Exento") {
      if (values.kind !== "transfer") issue("Exento solo aplica a impuestos trasladados", "factorType");
      return;
    }
    if (values.amount === null) return issue("Indica la tasa o cuota");
    if (values.factorType === "Tasa" && values.amount > 100) issue("La tasa va de 0 a 100%");
    if (values.factorType === "Cuota" && values.satTax !== "003") issue("La cuota solo aplica al IEPS", "factorType");
  });

export type TaxSchemaType = z.infer<typeof taxSchema>;

export const toTaxValues = (tax?: ITax): TaxSchemaType => ({
  name: tax?.name ?? "",
  satTax: tax?.satTax ?? "002",
  kind: tax?.kind ?? "transfer",
  factorType: tax?.factorType ?? "Tasa",
  amount: tax ? (tax.rate === null ? null : tax.factorType === "Tasa" ? Math.round(tax.rate * 100 * 10000) / 10000 : tax.rate) : 16,
  active: tax?.active ?? true,
});

export const toTaxInput = ({ amount, ...values }: TaxSchemaType): TaxInput => ({
  ...values,
  rate: values.factorType === "Exento" || amount === null ? null : values.factorType === "Tasa" ? amount / 100 : amount,
});
