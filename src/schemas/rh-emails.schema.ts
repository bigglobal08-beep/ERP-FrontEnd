import { z } from "zod";
import {
  MAX_RH_CC,
  MAX_SIGNATURE_TEXT,
  type IRhEmailSettings,
  type RhEmailSettingsInput,
} from "@/lib/adminEmployees/rhEmails";

// Mismos topes que el back (validators/employee-emails.validator). Los campos se llaman igual que los errores del
// PATCH (smtp.host...) para marcarlos donde van
const email = z
  .string()
  .trim()
  .max(200, "Máximo 200 caracteres")
  .refine((value) => z.email().safeParse(value).success, "El correo no es válido");
const optionalEmail = z
  .string()
  .trim()
  .max(200, "Máximo 200 caracteres")
  .refine((value) => value === "" || z.email().safeParse(value).success, "El correo no es válido");

export const rhEmailsSchema = z
  .object({
    enabled: z.boolean(),
    smtp: z.object({
      host: z.string().trim().max(200, "Máximo 200 caracteres"),
      port: z
        .number({ error: "Captura el puerto" })
        .int("Debe ser un número entero")
        .min(1, "Mínimo 1")
        .max(65535, "Máximo 65535"),
      secure: z.boolean(),
      user: z.string().trim().max(200, "Máximo 200 caracteres"),
      // Vacía = conservar la guardada
      password: z.string().max(500, "Máximo 500 caracteres"),
      fromName: z.string().trim().max(120, "Máximo 120 caracteres"),
      fromEmail: optionalEmail,
      replyTo: optionalEmail,
    }),
    // El error va en la lista completa (los chips no tienen campo propio)
    cc: z
      .array(z.string())
      .max(MAX_RH_CC, `Son máximo ${MAX_RH_CC} copias`)
      .superRefine((list, ctx) => {
        const invalid = list.find((item) => !email.safeParse(item).success);
        if (invalid) ctx.addIssue({ code: "custom", message: `El correo ${invalid} no es válido` });
        else if (new Set(list.map((item) => item.toLowerCase())).size !== list.length) {
          ctx.addIssue({ code: "custom", message: "Hay correos repetidos" });
        }
      }),
    signatureText: z.string().trim().max(MAX_SIGNATURE_TEXT, `Firma: máximo ${MAX_SIGNATURE_TEXT} caracteres`),
  })
  // Con el envío activo, lo mínimo del servidor de RH (el back lo vuelve a revisar, también la contraseña)
  .superRefine((values, ctx) => {
    if (!values.enabled) return;
    const required: [keyof typeof values.smtp, string][] = [
      ["host", "Escribe el servidor SMTP de RH"],
      ["fromName", "Escribe el nombre del remitente de RH"],
      ["fromEmail", "Escribe el correo remitente de RH"],
    ];
    for (const [field, message] of required) {
      if (!String(values.smtp[field]).trim()) ctx.addIssue({ code: "custom", path: ["smtp", field], message });
    }
  });

export type RhEmailsSchemaInput = z.input<typeof rhEmailsSchema>;
export type RhEmailsSchemaType = z.output<typeof rhEmailsSchema>;

export const toRhEmailsValues = (settings: IRhEmailSettings): RhEmailsSchemaInput => ({
  enabled: settings.enabled,
  smtp: {
    host: settings.smtp.host ?? "",
    port: settings.smtp.port || 587,
    secure: settings.smtp.secure,
    user: settings.smtp.user ?? "",
    password: "",
    fromName: settings.smtp.fromName ?? "",
    fromEmail: settings.smtp.fromEmail ?? "",
    replyTo: settings.smtp.replyTo ?? "",
  },
  cc: settings.cc ?? [],
  signatureText: settings.signatureText ?? "",
});

/** smtp va completo (contraseña vacía = conservar la guardada). Las plantillas no van: se guardan aparte, una por una. */
export const toRhEmailsInput = (values: RhEmailsSchemaType): RhEmailSettingsInput => ({
  enabled: values.enabled,
  smtp: {
    host: values.smtp.host || null,
    port: values.smtp.port,
    secure: values.smtp.secure,
    user: values.smtp.user || null,
    password: values.smtp.password,
    fromName: values.smtp.fromName || null,
    fromEmail: values.smtp.fromEmail || null,
    replyTo: values.smtp.replyTo || null,
  },
  cc: values.cc,
  signatureText: values.signatureText,
});
