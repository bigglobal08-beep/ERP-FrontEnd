import { z } from "zod";
import { RFC_PATTERN } from "@/lib/sat/catalogs";

// Datos fiscales opcionales (FieldsFiscal): mismas reglas que el back (clients.validator). Vacío = null.
export const fiscalSchema = z.object({
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => !value || RFC_PATTERN.test(value), "El RFC no tiene un formato válido"),
  businessName: z.string().trim().max(254, "Máximo 254 caracteres"),
  taxRegime: z.string().nullable(),
  zipCode: z
    .string()
    .trim()
    .refine((value) => !value || /^\d{5}$/.test(value), "El código postal debe tener 5 dígitos"),
  cfdiUse: z.string().nullable(),
});

export type FiscalValues = z.input<typeof fiscalSchema>;

export interface IFiscal {
  rfc: string | null;
  businessName: string | null;
  taxRegime: string | null;
  zipCode: string | null;
  cfdiUse: string | null;
}

export const toFiscalValues = (fiscal?: Partial<IFiscal> | null): FiscalValues => ({
  rfc: fiscal?.rfc ?? "",
  businessName: fiscal?.businessName ?? "",
  taxRegime: fiscal?.taxRegime ?? null,
  zipCode: fiscal?.zipCode ?? "",
  cfdiUse: fiscal?.cfdiUse ?? null,
});

export const toFiscalInput = (values: z.output<typeof fiscalSchema>): IFiscal => ({
  rfc: values.rfc || null,
  businessName: values.businessName || null,
  taxRegime: values.taxRegime || null,
  zipCode: values.zipCode || null,
  cfdiUse: values.cfdiUse || null,
});
