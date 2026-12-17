"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import { requestOvertime } from "@/app/actions/portal-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { HOURS_INFO, LFT_DAILY_HOURS, LFT_DAILY_WARNING, type IOvertime } from "@/lib/adminEmployees/overtime";
import type { IIncidencePerson } from "@/lib/adminEmployees/permits";
import {
  OWN_OVERTIME,
  overtimeRequestSchema,
  type OvertimeRequestSchemaInput,
  type OvertimeRequestSchemaType,
} from "@/schemas/overtime.schema";
import SecretDialog from "./SecretDialog";
import useMissingSignature from "./useMissingSignature";

const DEFAULTS: OvertimeRequestSchemaInput = { employeeId: OWN_OVERTIME, date: "", hours: 1, reason: "" };

/**
 * Capturar horas extras: de quién son (solo si la persona es líder de alguien), fecha, horas y motivo. "Capturar" abre
 * el paso de firma con NIP o contraseña. Si son de alguien del equipo, el líder firma y el empleado firma después.
 */
export default function OvertimeRequestDialog({
  team,
  onCreated,
  onClose,
}: {
  // Empleados a los que les puede capturar (vacío = no se muestra "¿De quién son?")
  team: IIncidencePerson[];
  onCreated: (overtime: IOvertime | null) => void;
  onClose: () => void;
}) {
  const methods = useZodForm(overtimeRequestSchema, { defaultValues: DEFAULTS });
  const showError = useActionError(methods.setError);
  const missingSignature = useMissingSignature();
  const [pending, setPending] = useState<OvertimeRequestSchemaType | null>(null);
  const hours = useWatch({ control: methods.control, name: "hours" });
  const ownerOptions = [
    { value: OWN_OVERTIME, label: "Mías" },
    ...team.map((person) => ({ value: person.id, label: `#${person.employeeNumber} ${person.name}` })),
  ];

  const onSubmit = (values: OvertimeRequestSchemaType) => {
    setPending(values);
    // Los datos siguen en el formulario hasta que se envían
    return false as const;
  };

  const onFailure = async (res: Parameters<typeof showError>[0]) => {
    if (await missingSignature(res)) return;
    // 400 con error en employeeId, date u hours: en su campo. Sin error (falta configurar quién firma) o 409: el mensaje
    if (res.status === 400 && res.fieldErrors?.length) {
      await showError(res);
      return;
    }
    await modalError(res.message);
  };

  const ownerName = (employeeId: string) => team.find((person) => person.id === employeeId)?.name ?? null;

  return (
    <FormDialog title="Capturar horas extras" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <div className="flex flex-col gap-1">
          <ConditionalRender cond={team.length > 0}>
            <FieldSelect<OvertimeRequestSchemaInput>
              name="employeeId"
              label="¿De quién son? *"
              options={ownerOptions}
              info="Como líder puedes capturar las de tu equipo: tú firmas al capturarlas y el empleado firma después."
            />
          </ConditionalRender>
          <div className="grid gap-2 sm:grid-cols-2">
            <FieldDate<OvertimeRequestSchemaInput> name="date" label="Fecha *" />
            <FieldNumber<OvertimeRequestSchemaInput> name="hours" label="Horas *" decimals={1} info={HOURS_INFO} />
          </div>
          <ConditionalRender cond={typeof hours === "number" && hours > LFT_DAILY_HOURS}>
            <div role="alert" className="alert alert-warning alert-soft py-2 text-sm">
              {LFT_DAILY_WARNING}
            </div>
          </ConditionalRender>
          <FieldTextarea<OvertimeRequestSchemaInput> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        </div>

        <button type="submit" className="btn btn-primary btn-sm mt-3">
          Capturar
        </button>
      </FormLayout>

      {pending && (
        <SecretDialog<IOvertime>
          title="Firmar y enviar"
          submitLabel="Firmar y enviar"
          loading="Enviando horas extras..."
          onConfirm={({ secret }) =>
            requestOvertime({
              employeeId: pending.employeeId === OWN_OVERTIME ? null : pending.employeeId,
              date: pending.date,
              hours: pending.hours,
              reason: pending.reason,
              secret,
            })
          }
          onSuccess={(res) => {
            const name = pending.employeeId === OWN_OVERTIME ? null : ownerName(pending.employeeId);
            onCreated(res.data ?? null);
            onClose();
            void modalSuccess(name ? `${res.message}. Le avisamos a ${name} para que las firme` : res.message || "Horas extras enviadas a firma");
          }}
          onFailure={onFailure}
          onClose={() => setPending(null)}
        >
          <p className="mb-2 text-sm">
            {pending.employeeId === OWN_OVERTIME
              ? "Confirma con tu NIP o contraseña para firmar tus horas extras."
              : `Firmas como líder de ${ownerName(pending.employeeId) ?? "tu equipo"}. Confirma con tu NIP o contraseña.`}
          </p>
        </SecretDialog>
      )}
    </FormDialog>
  );
}
