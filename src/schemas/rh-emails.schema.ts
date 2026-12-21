import { z } from "zod";
import { MAX_RH_CC, type IRhEmailSettings, type RhEmailSettingsInput } from "@/lib/adminEmployees/rhEmails";

// Mismos topes que el back (validators/employee-emails.validator). Los campos se llaman igual que los errores del
// PATCH (smtp.host, ownSmtp, templates.docExpiring.subject...) para marcarlos donde van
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

export const SMTP_MODES = ["company", "own"] as const;

export const rhEmailsSchema = z
  .object({
    enabled: z.boolean(),
    // Radio: el de la empresa o uno propio de RH
    ownSmtp: z.enum(SMTP_MODES),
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
    templates: z.object({
      docExpiring: z.object({
        enabled: z.boolean(),
        subject: z.string().trim().min(1, "Escribe el asunto").max(200, "Máximo 200 caracteres"),
        body: z.string().trim().min(1, "Escribe el texto").max(5000, "Máximo 5000 caracteres"),
      }),
    }),
  })
  // Con el envío activo y servidor propio, lo mínimo para mandar (el back lo vuelve a revisar)
  .superRefine((values, ctx) => {
    if (!values.enabled || values.ownSmtp !== "own") return;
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
  ownSmtp: settings.ownSmtp ? "own" : "company",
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
  templates: { docExpiring: { ...settings.templates.docExpiring } },
});

/** Con el servidor de la empresa no se manda smtp: el propio que ya estaba guardado se conserva. */
export const toRhEmailsInput = (values: RhEmailsSchemaType): RhEmailSettingsInput => ({
  enabled: values.enabled,
  ownSmtp: values.ownSmtp === "own",
  ...(values.ownSmtp === "own" && {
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
  }),
  cc: values.cc,
  templates: { docExpiring: values.templates.docExpiring },
});
