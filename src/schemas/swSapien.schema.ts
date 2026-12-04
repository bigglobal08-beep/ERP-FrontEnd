import { z } from "zod";
import type { FileValue } from "@/components/ui/form/FieldFile";
import type { ISwSapienSettings, SaveBillingInput } from "@/lib/swSapien/interface";

// Mismo valor que en company.schema: el select nativo no acepta "" como opción
export const FISCAL_NONE = "__none__";

const RFC_PATTERN = /^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/;

const hasExtension = (file: FileValue, extension: string) =>
  file instanceof File && file.name.toLowerCase().endsWith(extension);

export const swSapienSchema = (current?: ISwSapienSettings | null) =>
  z
    .object({
      provider: z.enum(["sw-sapien"]),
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

      // Cada ambiente tiene su propia cuenta: cambiar ambiente o usuario pide la contraseña otra vez
      const accountChanged =
        !!current &&
        (current.provider !== values.provider ||
          current.environment !== values.environment ||
          current.user !== values.user.toLowerCase());
      if (!values.password && (!current?.hasPassword || accountChanged)) {
        issue(
          ["password"],
          accountChanged
            ? "Escribe la contraseña: cambiaste el proveedor, el ambiente o el usuario"
            : "Escribe la contraseña de la cuenta de SW sapien",
        );
      }

      // El CSD es opcional al guardar (se puede subir después), pero si se captura algo va completo:
      // certificado, llave y contraseña juntos
      const { certificate, privateKey, keyPassword } = values.csd;
      if (!certificate && !privateKey && !keyPassword) return;

      if (!certificate) issue(["csd", "certificate"], "Sube el certificado (.cer)");
      else if (!hasExtension(certificate, ".cer")) issue(["csd", "certificate"], "El certificado debe ser un archivo .cer");
      if (!privateKey) issue(["csd", "privateKey"], "Sube la llave privada (.key)");
      else if (!hasExtension(privateKey, ".key")) issue(["csd", "privateKey"], "La llave privada debe ser un archivo .key");
      if (!keyPassword) issue(["csd", "keyPassword"], "Escribe la contraseña de la llave privada");
    });

export type SwSapienSchemaType = z.infer<ReturnType<typeof swSapienSchema>>;

// Lo que se manda a PUT /admin/settings/billing (el CSD se sube aparte)
export const toSaveBillingInput = (values: SwSapienSchemaType): SaveBillingInput => ({
  provider: values.provider,
  environment: values.environment,
  user: values.user.trim().toLowerCase(),
  password: values.password,
  issuer: {
    rfc: values.issuer.rfc.trim().toUpperCase(),
    businessName: values.issuer.businessName.trim(),
    taxRegime: values.issuer.taxRegime,
    zipCode: values.issuer.zipCode.trim(),
    series: values.issuer.series.trim(),
    nextFolio: values.issuer.nextFolio,
  },
  sendEmailToCustomer: values.sendEmailToCustomer,
});

export const toSwSapienValues = (settings?: ISwSapienSettings | null): SwSapienSchemaType => ({
  provider: settings?.provider ?? "sw-sapien",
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
