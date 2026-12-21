import { z } from "zod";
import { zonedIso } from "@/lib/adminEmployees/attendance";
import {
  datePartsIn,
  MAX_NOTICE_IMAGE_BYTES,
  NOTICE_IMAGE_TYPES,
  NOTICE_TEXT_MAX,
  NOTICE_TITLE_MAX,
  type CheckerNoticeInput,
  type ICheckerNotice,
} from "@/lib/adminEmployees/checkerNotices";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Imagen: File nuevo (se sube después de guardar), URL de la actual o null (sin imagen / quitarla)
const image = z.union([z.instanceof(File), z.string(), z.null()]).superRefine((value, ctx) => {
  if (!(value instanceof File)) return;
  if (!NOTICE_IMAGE_TYPES.includes(value.type)) ctx.addIssue({ code: "custom", message: "La imagen debe ser JPG, PNG o WebP" });
  else if (value.size > MAX_NOTICE_IMAGE_BYTES) ctx.addIssue({ code: "custom", message: "La imagen pesa más de 2 MB" });
});

export const checkerNoticeSchema = z
  .object({
    title: z.string().trim().min(1, "Escribe el título").max(NOTICE_TITLE_MAX, `Máximo ${NOTICE_TITLE_MAX} caracteres`),
    text: z.string().trim().max(NOTICE_TEXT_MAX, `Máximo ${NOTICE_TEXT_MAX} caracteres`),
    scope: z.enum(["all", "some"]),
    checkerIds: z.array(z.string()).max(100, "Máximo 100 checadores"),
    startMode: z.enum(["now", "at"]),
    startDate: z.string(),
    startTime: z.string(),
    endMode: z.enum(["never", "at"]),
    endDate: z.string(),
    endTime: z.string(),
    image,
  })
  .superRefine((values, ctx) => {
    if (values.scope === "some" && !values.checkerIds.length) {
      ctx.addIssue({ code: "custom", path: ["checkerIds"], message: "Elige al menos un checador" });
    }
    for (const [mode, date, time] of [
      [values.startMode === "at", "startDate", "startTime"],
      [values.endMode === "at", "endDate", "endTime"],
    ] as const) {
      if (!mode) continue;
      if (!DATE.test(values[date])) ctx.addIssue({ code: "custom", path: [date], message: "Elige la fecha" });
      if (!TIME.test(values[time])) ctx.addIssue({ code: "custom", path: [time], message: "Elige la hora" });
    }
  });

export type CheckerNoticeSchemaInput = z.input<typeof checkerNoticeSchema>;
export type CheckerNoticeSchemaType = z.output<typeof checkerNoticeSchema>;

export const toCheckerNoticeValues = (notice: ICheckerNotice | null, timeZone: string): CheckerNoticeSchemaInput => {
  const start = notice?.startsAt ? datePartsIn(notice.startsAt, timeZone) : null;
  const end = notice?.endsAt ? datePartsIn(notice.endsAt, timeZone) : null;
  return {
    title: notice?.title ?? "",
    text: notice?.text ?? "",
    scope: !notice || notice.allCheckers ? "all" : "some",
    checkerIds: notice?.allCheckers ? [] : (notice?.checkers.map((checker) => checker.id) ?? []),
    startMode: start ? "at" : "now",
    startDate: start?.date ?? "",
    startTime: start?.time ?? "",
    endMode: end ? "at" : "never",
    endDate: end?.date ?? "",
    endTime: end?.time ?? "",
    image: notice?.imageUrl ?? null,
  };
};

/** Las horas se capturan en la zona de la empresa y van en ISO con esa zona. active no se toca aquí (Pausar). */
export const toCheckerNoticeInput = (values: CheckerNoticeSchemaType, timeZone: string): Omit<CheckerNoticeInput, "active"> => ({
  title: values.title,
  text: values.text,
  checkerIds: values.scope === "all" ? [] : values.checkerIds,
  startsAt: values.startMode === "at" ? zonedIso(values.startDate, values.startTime, timeZone) : null,
  endsAt: values.endMode === "at" ? zonedIso(values.endDate, values.endTime, timeZone) : null,
});

const sameInstant = (a: string | null, b: string | null) => (a && b ? new Date(a).getTime() === new Date(b).getTime() : a === b);

/** PATCH: solo lo que cambió respecto al aviso guardado. */
export function changedNoticeFields(
  input: Omit<CheckerNoticeInput, "active">,
  notice: ICheckerNotice,
): Partial<CheckerNoticeInput> {
  const body: Partial<CheckerNoticeInput> = {};
  if (input.title !== notice.title) body.title = input.title;
  if (input.text !== notice.text) body.text = input.text;
  const saved = notice.allCheckers ? [] : notice.checkers.map((checker) => checker.id);
  if ([...input.checkerIds].sort().join() !== [...saved].sort().join()) body.checkerIds = input.checkerIds;
  if (!sameInstant(input.startsAt, notice.startsAt)) body.startsAt = input.startsAt;
  if (!sameInstant(input.endsAt, notice.endsAt)) body.endsAt = input.endsAt;
  return body;
}

/** El fin debe ser después del inicio (con "Ahora", si ya pasó lo dice el back con su mensaje). */
export const endBeforeStart = (input: Pick<CheckerNoticeInput, "startsAt" | "endsAt">) =>
  !!input.endsAt && !!input.startsAt && new Date(input.endsAt).getTime() <= new Date(input.startsAt).getTime();
