import { z } from "zod";
import type { ICompanyOwner, UpdateCompanyOwnerInput } from "@/lib/companies/interface";

// Mismas reglas que el back (updateCompanyOwnerSchema)
export const companyOwnerSchema = z.object({
  name: z.string().trim().min(1, "Escribe el nombre").max(120, "Máximo 120 caracteres"),
  email: z.string().trim().toLowerCase().pipe(z.email("Ingresa un correo válido")),
});

export type CompanyOwnerSchemaInput = z.input<typeof companyOwnerSchema>;
export type CompanyOwnerSchemaType = z.output<typeof companyOwnerSchema>;

/** Solo lo que cambió respecto a lo guardado. */
export const toCompanyOwnerInput = (values: CompanyOwnerSchemaType, owner: ICompanyOwner): UpdateCompanyOwnerInput => ({
  ...(values.name !== owner.name && { name: values.name }),
  ...(values.email !== owner.email.toLowerCase() && { email: values.email }),
});
