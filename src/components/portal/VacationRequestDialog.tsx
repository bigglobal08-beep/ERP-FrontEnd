"use client";

import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import { previewMyVacation, requestVacation } from "@/app/actions/portal-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { daysText, type IVacation, type IVacationPreview } from "@/lib/adminEmployees/vacations";
import { isBusinessDate } from "@/schemas/employee-settings.schema";
import {
  vacationRequestSchema,
  type VacationRequestSchemaInput,
  type VacationRequestSchemaType,
} from "@/schemas/vacation.schema";
import SecretDialog from "./SecretDialog";
import useMissingSignature from "./useMissingSignature";

const DEFAULTS: VacationRequestSchemaInput = { startDate: "", endDate: "", reason: "" };
// Espera tras el último cambio de fechas antes de pedir la vista previa
const PREVIEW_DEBOUNCE_MS = 300;

// Vista previa de un rango: la respuesta (o el error) se guarda con su rango, así una vieja no se muestra con fechas nuevas
type PreviewState = { key: string; data: IVacationPreview | null; error: string | null };

/**
 * Pedir vacaciones: primer y último día, motivo opcional y la vista previa del back (días que se descuentan, regreso,
 * adelantadas y si se puede). "Pedir" abre el paso de firma con NIP o contraseña.
 */
export default function VacationRequestDialog({
  onCreated,
  onClose,
}: {
  onCreated: (vacation: IVacation | null) => void;
  onClose: () => void;
}) {
  const methods = useZodForm(vacationRequestSchema, { defaultValues: DEFAULTS });
  const showError = useActionError(methods.setError);
  const missingSignature = useMissingSignature();
  const [pending, setPending] = useState<VacationRequestSchemaType | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [startDate, endDate] = useWatch({ control: methods.control, name: ["startDate", "endDate"] });
  const complete = isBusinessDate(startDate) && isBusinessDate(endDate) && endDate >= startDate;
  const key = complete ? `${startDate}|${endDate}` : "";

  useEffect(() => {
    if (!key) return;
    let alive = true;
    const [start, end] = key.split("|");
    const timer = window.setTimeout(async () => {
      const res = await previewMyVacation(start, end);
      if (!alive) return;
      setPreview({ key, data: res.success ? (res.data ?? null) : null, error: res.success ? null : res.message });
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [key]);

  // Solo vale la vista previa de las fechas que se ven ahora
  const current = preview && preview.key === key ? preview : null;
  const loading = !!key && !current;
  const problem = current?.data?.problem ?? current?.error ?? null;
  const canRequest = !!current?.data && !current.data.problem;

  const onSubmit = (values: VacationRequestSchemaType) => {
    if (!canRequest) return false as const;
    setPending(values);
    // Los datos siguen en el formulario hasta que se envían
    return false as const;
  };

  const onFailure = async (res: Parameters<typeof showError>[0]) => {
    if (await missingSignature(res)) return;
    // 400 con error en startDate o endDate (ej. sin saldo suficiente): se marca en su campo. 409: se cruzan con otras
    if (res.status === 400 && res.fieldErrors?.length) {
      await showError(res);
      return;
    }
    await modalError(res.message);
  };

  return (
    <FormDialog title="Pedir vacaciones" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <div className="flex flex-col gap-1">
          <div className="grid gap-2 sm:grid-cols-2">
            <FieldDate<VacationRequestSchemaInput> name="startDate" label="Primer día *" />
            <FieldDate<VacationRequestSchemaInput> name="endDate" label="Último día *" min={startDate || undefined} />
          </div>
          <FieldTextarea<VacationRequestSchemaInput> name="reason" label="Motivo" maxLength={250} hint="Opcional. Hasta 250 caracteres" />
        </div>

        <div className="mt-2 min-h-10" aria-live="polite">
          {!key ? (
            <p className="text-base-content/60 text-sm">Elige el primer y el último día para ver cuántos días se descuentan.</p>
          ) : loading ? (
            <p className="text-base-content/60 flex items-center gap-2 text-sm">
              <span className="loading loading-spinner loading-xs" aria-hidden="true" />
              Calculando…
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {current?.data && (
                <p className="text-sm">
                  Se descuentan <strong>{daysText(current.data.days)}</strong> · Regresas el{" "}
                  <strong>{formatShortDate(current.data.returnDate)}</strong>
                </p>
              )}
              <ConditionalRender cond={!!current?.data && current.data.advanceDays > 0}>
                <div role="alert" className="alert alert-warning alert-soft py-2 text-sm">
                  {daysText(current?.data?.advanceDays ?? 0)} saldrán adelantados de tu siguiente aniversario
                </div>
              </ConditionalRender>
              <ConditionalRender cond={!!problem}>
                <p className="text-error text-sm">{problem}</p>
              </ConditionalRender>
            </div>
          )}
        </div>

        <button type="submit" className="btn btn-primary btn-sm mt-3" disabled={!canRequest}>
          Pedir
        </button>
      </FormLayout>

      {pending && (
        <SecretDialog<IVacation>
          title="Firmar y enviar"
          submitLabel="Firmar y enviar"
          loading="Enviando vacaciones..."
          onConfirm={({ secret }) =>
            requestVacation({ startDate: pending.startDate, endDate: pending.endDate, reason: pending.reason || null, secret })
          }
          onSuccess={(res) => {
            onCreated(res.data ?? null);
            onClose();
            void modalSuccess(res.message || "Vacaciones enviadas a autorización");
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
