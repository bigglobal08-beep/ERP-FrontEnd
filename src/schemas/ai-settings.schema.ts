import { z } from "zod";
import { AI_PROVIDERS, type AiProviderKey, type IAiSettings } from "@/lib/ai/interface";

const AMOUNT = /^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/;
const toNumber = (text: string) => Number(text.replace(/,/g, ""));

/**
 * Cantidad en USD, capturada como texto: un campo vacío se queda vacío y se pide. Con FieldNumber pasaría a 0 al salir
 * del campo, y con un precio en 0 los topes no funcionan.
 */
const amount = (label: string, { max, decimals }: { max: number; decimals: number }) =>
  z
    .string()
    .trim()
    .min(1, `${label}: escribe la cantidad`)
    .refine((text) => !text || AMOUNT.test(text), `${label}: escribe solo números, ej. 1250.50`)
    .refine((text) => !AMOUNT.test(text) || (text.split(".")[1]?.length ?? 0) <= decimals, `${label}: usa hasta ${decimals} decimales`)
    .refine((text) => !AMOUNT.test(text) || toNumber(text) <= max, `${label}: el máximo es ${max.toLocaleString("en-US")}`)
    .transform(toNumber);

const price = (label: string) => amount(label, { max: 10_000, decimals: 6 });
const limit = (label: string) => amount(label, { max: 1_000_000, decimals: 2 });

/** saved: proveedor de la IA ya conectada; con otro (o sin ninguna) se piden la key y el aviso. */
export const aiSettingsSchema = (saved: AiProviderKey | null) =>
  z
    .object({
      enabled: z.boolean(),
      provider: z.enum(AI_PROVIDERS, "Elige el proveedor"),
      apiKey: z.string().trim().max(500, "La API key es demasiado larga"),
      model: z
        .string()
        .nullable()
        .refine((value) => !!value, "Elige el modelo: usa «Probar y ver modelos»")
        .transform((value) => value ?? ""),
      prices: z.object({
        input: price("Precio de entrada"),
        output: price("Precio de salida"),
        cachedInput: price("Precio de entrada en caché"),
      }),
      companyLimitUsd: limit("Tope de la empresa"),
      // Vacío = solo el tope de la empresa
      defaultUserLimitUsd: z.union([
        z
          .string()
          .trim()
          .length(0)
          .transform(() => null),
        limit("Tope por usuario"),
      ]),
      userLimits: z.array(
        z.object({
          userId: z
            .string()
            .nullable()
            .refine((value) => !!value, "Elige el usuario de la excepción")
            .transform((value) => value ?? ""),
          limitUsd: limit("Tope de la excepción"),
        }),
      ),
      acceptNotice: z.boolean(),
    })
    .superRefine((values, ctx) => {
      const repeated = values.userLimits.findIndex(
        ({ userId }, index) => userId && values.userLimits.findIndex((other) => other.userId === userId) !== index,
      );
      if (repeated >= 0) ctx.addIssue({ code: "custom", path: ["userLimits", repeated, "userId"], message: "Ese usuario ya tiene una excepción" });
      if (values.provider === saved) return;
      if (!values.apiKey) ctx.addIssue({ code: "custom", path: ["apiKey"], message: "Escribe la API key" });
      if (!values.acceptNotice) ctx.addIssue({ code: "custom", path: ["acceptNotice"], message: "Acepta el aviso para continuar" });
    });

export type AiSettingsFormValues = z.input<ReturnType<typeof aiSettingsSchema>>;
export type AiSettingsValues = z.output<ReturnType<typeof aiSettingsSchema>>;

export const EMPTY_PRICES = { input: "", output: "", cachedInput: "" };

export const aiSettingsDefaults = (settings: IAiSettings | null): AiSettingsFormValues =>
  settings
    ? {
        enabled: settings.enabled,
        provider: settings.provider,
        apiKey: "",
        model: settings.model,
        prices: {
          input: String(settings.prices.input),
          output: String(settings.prices.output),
          cachedInput: String(settings.prices.cachedInput),
        },
        companyLimitUsd: String(settings.companyLimitUsd),
        defaultUserLimitUsd: settings.defaultUserLimitUsd === null ? "" : String(settings.defaultUserLimitUsd),
        userLimits: settings.userLimits.map(({ userId, limitUsd }) => ({ userId, limitUsd: String(limitUsd) })),
        acceptNotice: false,
      }
    : {
        enabled: true,
        provider: "anthropic",
        apiKey: "",
        model: null,
        prices: { ...EMPTY_PRICES },
        companyLimitUsd: "",
        defaultUserLimitUsd: "",
        userLimits: [],
        acceptNotice: false,
      };
