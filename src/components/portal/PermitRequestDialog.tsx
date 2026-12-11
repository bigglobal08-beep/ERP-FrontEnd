"use client";

import { useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import toast from "react-hot-toast";
import { requestPermit } from "@/app/actions/portal-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { addBusinessDays } from "@/lib/adminEmployees/absences";
import {
  PERMIT_FUTURE_DAYS,
  PERMIT_MAX_DAYS,
  PERMIT_MODE_OPTIONS,
  PERMIT_PAST_DAYS,
  RETURN_DATE_INFO,
  type IPermit,
  type PermitRequestInput,
} from "@/lib/adminEmployees/permits";
import type { IPortalPermitType } from "@/lib/portal/interface";
import {
  permitRequestSchema,
  type PermitRequestSchemaInput,
  type PermitRequestSchemaType,
} from "@/schemas/permit.schema";
import SecretDialog from "./SecretDialog";
import useMissingSignature from "./useMissingSignature";

const DEFAULTS: PermitRequestSchemaInput = {
  typeId: "",
  mode: "days",
  startDate: "",
  endDate: null,
  startTime: "",
  endTime: "",
  returnDate: "",
  reason: "",
};

// Por días: el día siguiente al último. Por horas: el mismo día
function suggestReturn(form: UseFormReturn<PermitRequestSchemaInput>) {
  // Si la persona ya eligió la fecha de regreso, no se toca
  if (form.getFieldState("returnDate").isDirty) return;
  const { mode, startDate, endDate } = form.getValues();
  const suggestion = mode === "hours" ? startDate : endDate ? addBusinessDays(endDate, 1) : "";
  if (suggestion) form.setValue("returnDate", suggestion, { shouldValidate: form.formState.isSubmitted });
}

/** Solo los campos del modo elegido (el back rechaza los del otro modo). */
function toInput(values: PermitRequestSchemaType, secret: string): PermitRequestInput {
  const base = { typeId: values.typeId, mode: values.mode, startDate: values.startDate, returnDate: values.returnDate, reason: values.reason, secret };
  return values.mode === "hours"
    ? { ...base, startTime: values.startTime, endTime: values.endTime }
    : { ...base, endDate: values.endDate ?? values.startDate };
}

/** Pedir permiso: el formulario y, al enviar, el modal de NIP o contraseña para firmarlo. */
export default function PermitRequestDialog({
  types,
  typesError,
  today,
  onCreated,
  onClose,
}: {
  types: IPortalPermitType[];
  typesError: string | null;
  // Hoy (AAAA-MM-DD) en la zona del portal
  today: string;
  onCreated: (permit: IPermit) => void;
  onClose: () => void;
}) {
  const methods = useZodForm(permitRequestSchema, { defaultValues: DEFAULTS });
  const showError = useActionError(methods.setError);
  const missingSignature = useMissingSignature();
  const [pending, setPending] = useState<PermitRequestSchemaType | null>(null);
  const [mode, startDate] = useWatch({ control: methods.control, name: ["mode", "startDate"] });
  const typeOptions = types.map((type) => ({ value: type.id, label: `${type.name} · ${type.withPay ? "Con goce" : "Sin goce"}` }));
  const minDate = addBusinessDays(today, -PERMIT_PAST_DAYS);
  const maxDate = addBusinessDays(today, PERMIT_FUTURE_DAYS);

  const onSubmit = (values: PermitRequestSchemaType) => {
    setPending(values);
    // Los datos siguen en el formulario hasta que el permiso se envía
    return false as const;
  };

  const onFailure = async (res: Parameters<typeof showError>[0]) => {
    if (await missingSignature(res)) return;
    // 400 con error en un campo: se marca. 400 sin error: falta configurar quién autoriza. 409: se cruza con otro permiso
    if (res.status === 400 && res.fieldErrors?.length) {
      await showError(res);
      return;
    }
    await modalError(res.message);
  };

  return (
    <FormDialog title="Pedir permiso" onClose={onClose}>
      {typesError ? (
        <p className="text-error text-sm">{typesError}</p>
      ) : !types.length ? (
        <p className="text-base-content/70 text-sm">Tu empresa no tiene tipos de permiso activos. Pide a Recursos Humanos que los configure.</p>
      ) : (
        <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
          <div className="flex flex-col gap-1">
            <FieldSelect<PermitRequestSchemaInput> name="typeId" label="Tipo *" options={typeOptions} placeholder="Elige el tipo" />
            <FieldRadio<PermitRequestSchemaInput>
              name="mode"
              label="Modo *"
              options={PERMIT_MODE_OPTIONS}
              variant="buttons"
              orientation="horizontal"
              onChange={(_, form) => suggestReturn(form)}
            />
            <ConditionalRender cond={mode === "days"}>
              <div className="grid gap-2 sm:grid-cols-2">
                <FieldDate<PermitRequestSchemaInput>
                  name="startDate"
                  label="Primer día *"
                  min={minDate}
                  max={maxDate}
                  onChange={(_, form) => suggestReturn(form)}
                />
                <FieldDate<PermitRequestSchemaInput>
                  name="endDate"
                  label="Último día *"
                  hint={`Hasta ${PERMIT_MAX_DAYS} días`}
                  min={startDate || minDate}
                  max={startDate ? addBusinessDays(startDate, PERMIT_MAX_DAYS - 1) : maxDate}
                  onChange={(_, form) => suggestReturn(form)}
                />
              </div>
            </ConditionalRender>
            <ConditionalRender cond={mode === "hours"}>
              <FieldDate<PermitRequestSchemaInput>
                name="startDate"
                label="Día *"
                min={minDate}
                max={maxDate}
                onChange={(_, form) => suggestReturn(form)}
              />
              <div className="grid grid-cols-2 gap-2">
                <FieldText<PermitRequestSchemaInput> name="startTime" label="Hora de inicio *" type="time" />
                <FieldText<PermitRequestSchemaInput> name="endTime" label="Hora de fin *" type="time" />
              </div>
            </ConditionalRender>
            <FieldDate<PermitRequestSchemaInput> name="returnDate" label="Fecha de regreso *" info={RETURN_DATE_INFO} min={startDate || minDate} />
            <FieldTextarea<PermitRequestSchemaInput> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
          </div>
          <p className="text-base-content/60 mt-2 text-xs">
            Puedes pedirlo hasta {PERMIT_PAST_DAYS} días atrás (si la prenómina sigue abierta) y hasta un año adelante.
          </p>
          <button type="submit" className="btn btn-primary btn-sm mt-3">
            Firmar y enviar
          </button>
        </FormLayout>
      )}

      {pending && (
        <SecretDialog<IPermit>
          title="Firmar y enviar"
          submitLabel="Firmar y enviar"
          loading="Enviando permiso..."
          onConfirm={({ secret }) => requestPermit(toInput(pending, secret))}
          onSuccess={(res) => {
            toast.success(res.message || "Permiso enviado a autorización");
            if (res.data) onCreated(res.data);
            onClose();
          }}
          onFailure={onFailure}
          onClose={() => setPending(null)}
        >
          <p className="mb-2 text-sm">Confirma con tu NIP o contraseña para firmar tu solicitud.</p>
        </SecretDialog>
      )}
    </FormDialog>
  );
}
