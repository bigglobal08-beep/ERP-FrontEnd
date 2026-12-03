import { z } from "zod";
import type { FileValue } from "@/components/ui/form/FieldFile";
import type { ISwSapienSettings } from "@/lib/swSapien/interface";

// Mismo valor que en company.schema: el select nativo no acepta "" como opción
export const FISCAL_NONE = "__none__";

const RFC_PATTERN = /^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/;

const hasExtension = (file: FileValue, extension: string) =>
  file instanceof File && file.name.toLowerCase().endsWith(extension);

export const swSapienSchema = (current?: ISwSapienSettings | null) =>
  z
    .object({
      environment: z.enum(["test", "production"]),
      user: z.email("Ingresa el correo de la cuenta de SW sapien"),
      // Vacío = conservar la guardada
      password: z.string().max(128, "La contraseña admite máximo 128 caracteres"),
      issuer: z.object({
        rfc: z
          .string()
          .trim()
          .refine((v) => RFC_PATTERN.test(v.toUpperCase()), "El RFC no tiene un formato válido"),
        businessName: z
          .string()
          .trim()
          .min(1, "Escribe la razón social tal como aparece en la constancia fiscal")
          .max(254, "Razón social: máximo 254 caracteres"),
        taxRegime: z.string().refine((v) => v !== FISCAL_NONE, "Elige el régimen fiscal"),
        zipCode: z.string().trim().regex(/^\d{5}$/, "El código postal debe tener 5 dígitos"),
        series: z
          .string()
          .trim()
          .max(25, "La serie admite máximo 25 caracteres")
          .regex(/^[A-Za-z0-9]*$/, "La serie solo admite letras y números"),
        nextFolio: z.number("Escribe el siguiente folio").int("El folio debe ser entero").min(1, "El folio empieza en 1"),
      }),
      csd: z.object({
        certificate: z.custom<FileValue>(),
        privateKey: z.custom<FileValue>(),
        // Vacío = conservar la guardada
        keyPassword: z.string(),
      }),
      sendEmailToCustomer: z.boolean(),
    })
    .superRefine((values, ctx) => {
      const issue = (path: (string | number)[], message: string) =>
        ctx.addIssue({ code: "custom", path, message });

      if (!current?.hasPassword && !values.password) {
        issue(["password"], "Escribe la contraseña de la cuenta de SW sapien");
      }

      // El CSD se sube completo: certificado, llave y contraseña van juntos
      const { certificate, privateKey, keyPassword } = values.csd;
      const changingCsd = !!certificate || !!privateKey || !!keyPassword;
      const hasCsd = !!current?.csd.certificateNumber;
      if (!changingCsd && hasCsd) return;

      if (!certificate) issue(["csd", "certificate"], "Sube el certificado (.cer)");
      else if (!hasExtension(certificate, ".cer")) issue(["csd", "certificate"], "El certificado debe ser un archivo .cer");
      if (!privateKey) issue(["csd", "privateKey"], "Sube la llave privada (.key)");
      else if (!hasExtension(privateKey, ".key")) issue(["csd", "privateKey"], "La llave privada debe ser un archivo .key");
      if (!keyPassword) issue(["csd", "keyPassword"], "Escribe la contraseña de la llave privada");
    });

export type SwSapienSchemaType = z.infer<ReturnType<typeof swSapienSchema>>;

export const toSwSapienValues = (settings?: ISwSapienSettings | null): SwSapienSchemaType => ({
  environment: settings?.environment ?? "test",
  user: settings?.user ?? "",
  password: "",
  issuer: {
    rfc: settings?.issuer.rfc ?? "",
    businessName: settings?.issuer.businessName ?? "",
    taxRegime: settings?.issuer.taxRegime || FISCAL_NONE,
    zipCode: settings?.issuer.zipCode ?? "",
    series: settings?.issuer.series ?? "",
    nextFolio: settings?.issuer.nextFolio ?? 1,
  },
  csd: { certificate: null, privateKey: null, keyPassword: "" },
  sendEmailToCustomer: settings?.sendEmailToCustomer ?? true,
});
