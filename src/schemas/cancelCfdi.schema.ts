import { z } from "zod";

const UUID_PATTERN = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;

// Motivo 01 exige el UUID de la factura que sustituye; los demás no lo llevan
export const cancelCfdiSchema = z
  .object({
    motive: z.enum(["01", "02", "03", "04"]),
    substitution: z.string().trim(),
  })
  .superRefine((values, ctx) => {
    if (values.motive !== "01") return;
    if (!values.substitution) {
      ctx.addIssue({ code: "custom", path: ["substitution"], message: "Escribe el UUID de la factura que la sustituye" });
    } else if (!UUID_PATTERN.test(values.substitution)) {
      ctx.addIssue({ code: "custom", path: ["substitution"], message: "El folio fiscal (UUID) no tiene un formato válido" });
    }
  });

export type CancelCfdiSchemaType = z.infer<typeof cancelCfdiSchema>;

export const defaultCancelCfdi: CancelCfdiSchemaType = { motive: "02", substitution: "" };
