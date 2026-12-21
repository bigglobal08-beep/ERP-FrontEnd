"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { useWatch, type Control } from "react-hook-form";
import {
  createCheckerNotice,
  removeCheckerNoticeImage,
  updateCheckerNotice,
  uploadCheckerNoticeImage,
} from "@/app/actions/checker-notices-actions";
import { NoticeSlideCard } from "@/components/checkerDevice/NoticeCarousel";
import FieldImage from "@/components/ui/form/FieldImage";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import type { Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { NOTICE_IMAGE_ACCEPT, NOTICE_TEXT_MAX, NOTICE_TITLE_MAX, type ICheckerNotice } from "@/lib/adminEmployees/checkerNotices";
import { timezoneLabel } from "@/lib/adminEmployees/interface";
import {
  changedNoticeFields,
  checkerNoticeSchema,
  endBeforeStart,
  toCheckerNoticeInput,
  toCheckerNoticeValues,
  type CheckerNoticeSchemaInput,
  type CheckerNoticeSchemaType,
} from "@/schemas/checker-notice.schema";

type Values = CheckerNoticeSchemaInput;

// Los errores del back vienen con el nombre del body: van a la fecha de su campo
const mapField = (field: string) => (field === "endsAt" ? "endDate" : field === "startsAt" ? "startDate" : field);

/** Vista previa con el mismo diseño de la tablet. La imagen nueva se ve con un blob temporal. */
function NoticePreview({ control }: { control: Control<Values, unknown, CheckerNoticeSchemaType> }) {
  const [title, text, image] = useWatch({ control, name: ["title", "text", "image"] });
  const imageUrl = useMemo(
    () => (image instanceof File ? URL.createObjectURL(image) : typeof image === "string" && image ? image : null),
    [image],
  );
  useEffect(() => {
    if (!(image instanceof File) || !imageUrl) return;
    return () => URL.revokeObjectURL(imageUrl);
  }, [image, imageUrl]);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">Vista previa en el checador</span>
      <div className="bg-base-100 border-base-300 rounded-box h-80 border p-2">
        <NoticeSlideCard key={imageUrl ?? "none"} slide={{ title: title ?? "", text: text ?? "", imageUrl }} compact />
      </div>
    </div>
  );
}

/** Fecha y hora en la zona de la empresa. */
function DateTimeFields({
  date,
  time,
  timeLabel,
}: {
  date: "startDate" | "endDate";
  time: "startTime" | "endTime";
  timeLabel: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <FieldText<Values> name={date} type="date" aria-label={`Fecha de ${timeLabel}`} />
      <FieldText<Values> name={time} type="time" aria-label={`Hora de ${timeLabel}`} />
    </div>
  );
}

/** Nuevo o editar aviso. La imagen se sube después de guardar el aviso: si falla, el aviso ya quedó guardado. */
export default function CheckerNoticeDialog({
  notice,
  checkers,
  timeZone,
  onClose,
}: {
  notice: ICheckerNotice | null;
  // Checadores activos (catálogo)
  checkers: { id: string; name: string }[];
  // Zona de la empresa: las fechas se capturan y se mandan en ella
  timeZone: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const methods = useZodForm(checkerNoticeSchema, { defaultValues: toCheckerNoticeValues(notice, timeZone) });
  const showError = useActionError(methods.setError, mapField);
  const [scope, startMode, endMode] = useWatch({ control: methods.control, name: ["scope", "startMode", "endMode"] });

  // Los archivados que ya tenía el aviso se conservan si se dejan (el back los acepta)
  const checkerOptions: Many2oneOption[] = [
    ...checkers.map((checker) => ({ value: checker.id, label: checker.name })),
    ...(notice?.allCheckers ? [] : (notice?.checkers ?? []))
      .filter((checker) => !checkers.some((item) => item.id === checker.id))
      .map((checker) => ({ value: checker.id, label: `${checker.name} (archivado)` })),
  ];
  const zoneHint = `Hora de la empresa: ${timezoneLabel(timeZone)}`;

  const saveImage = async (id: string, image: CheckerNoticeSchemaType["image"]) => {
    if (image instanceof File) {
      const formData = new FormData();
      formData.append("image", image);
      const res = await withLoading(uploadCheckerNoticeImage(id, formData), "Subiendo imagen...");
      return res.success ? null : res.message;
    }
    if (image === null && notice?.imageUrl) {
      const res = await withLoading(removeCheckerNoticeImage(id), "Quitando imagen...");
      return res.success ? null : res.message;
    }
    return null;
  };

  const onSubmit = async (values: CheckerNoticeSchemaType) => {
    const input = toCheckerNoticeInput(values, timeZone);
    if (endBeforeStart(input)) {
      methods.setError("endDate", { type: "manual", message: "La fecha de fin debe ser después de la de inicio" });
      return false;
    }
    const imageChanged = values.image instanceof File || (values.image === null && !!notice?.imageUrl);
    const body = notice ? changedNoticeFields(input, notice) : null;
    if (notice && body && !Object.keys(body).length && !imageChanged) return onClose();

    const confirmed = await modalConfirm(
      notice ? "¿Seguro que quieres guardar el aviso?" : "¿Seguro que quieres publicar el aviso?",
    );
    if (!confirmed) return false;

    let id = notice?.id;
    let message = "";
    if (!notice || (body && Object.keys(body).length)) {
      const res = await withLoading(
        notice ? updateCheckerNotice(notice.id, body!) : createCheckerNotice({ ...input, active: true }),
        "Guardando aviso...",
      );
      if (!res.success || !res.data) {
        await showError(res);
        return false;
      }
      id = res.data.id;
      message = res.message;
    }

    const imageError = await saveImage(id!, values.image);
    onClose();
    router.refresh();
    if (imageError) {
      await modalWarning(`El aviso se guardó, pero la imagen no: ${imageError}`);
      return;
    }
    await modalSuccess(message || "Aviso guardado correctamente");
  };

  return (
    <FormDialog title={notice ? "Editar aviso" : "Nuevo aviso"} onClose={onClose} wide>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <div className="grid gap-4 md:grid-cols-[1fr_18rem]">
          <div className="flex min-w-0 flex-col gap-1">
            <FieldText<Values> name="title" label="Título *" maxLength={NOTICE_TITLE_MAX} />
            <FieldTextarea<Values> name="text" label="Texto" rows={4} maxLength={NOTICE_TEXT_MAX} />
            <FieldRadio<Values>
              name="scope"
              label="Dónde se muestra"
              info="En todos incluye los checadores que se den de alta después."
              options={[
                { value: "all", label: "En todos los checadores" },
                { value: "some", label: "En checadores específicos" },
              ]}
            />
            {scope === "some" && (
              <FieldMany2many<Values>
                name="checkerIds"
                label="Checadores *"
                options={checkerOptions}
                placeholder="Elige los checadores"
                emptyText="No hay checadores activos"
              />
            )}
            <FieldRadio<Values>
              name="startMode"
              label="Inicio"
              orientation="horizontal"
              hint={startMode === "at" ? zoneHint : undefined}
              options={[
                { value: "now", label: "Ahora" },
                { value: "at", label: "Fecha y hora" },
              ]}
            />
            {startMode === "at" && <DateTimeFields date="startDate" time="startTime" timeLabel="inicio" />}
            <FieldRadio<Values>
              name="endMode"
              label="Fin"
              orientation="horizontal"
              info="A esa hora deja de mostrarse solo."
              hint={endMode === "at" ? zoneHint : undefined}
              options={[
                { value: "never", label: "Sin fin" },
                { value: "at", label: "Fecha y hora" },
              ]}
            />
            {endMode === "at" && <DateTimeFields date="endDate" time="endTime" timeLabel="fin" />}
            <FieldImage<Values>
              name="image"
              label="Imagen"
              accept={NOTICE_IMAGE_ACCEPT}
              hint="Opcional. JPG, PNG o WebP, máximo 2 MB."
              size="h-32 w-48"
            />
          </div>
          <NoticePreview control={methods.control} />
        </div>
        <div className="mt-2 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm">
            {notice ? "Guardar" : "Publicar"}
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}
