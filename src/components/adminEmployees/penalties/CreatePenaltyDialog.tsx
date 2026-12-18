"use client";

import { useWatch } from "react-hook-form";
import { createPenalty } from "@/app/actions/penalties-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldChoice from "@/components/ui/form/FieldChoice";
import FieldDays from "@/components/ui/form/FieldDays";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  DAYS_INFO,
  latesText,
  PENALTY_TYPE_LABELS,
  periodText,
  REASON_PLACEHOLDER,
  type IAbsenceCandidate,
  type ILateCandidate,
  type IPenalty,
  type PenaltyType,
} from "@/lib/adminEmployees/penalties";
import { penaltySchema, type PenaltySchemaInput, type PenaltySchemaType } from "@/schemas/penalty.schema";

/**
 * Crear penalización desde Pendientes: el empleado va fijo. Por faltas (sus faltas pendientes, las marcadas ya
 * elegidas) o por retardos (los del periodo, con los sugeridos elegidos; deben ser exactamente los que pide). Los días
 * de castigo se eligen en el calendario, de hoy en adelante; el back revisa que le toquen según su turno.
 */
export default function CreatePenaltyDialog({
  type: initialType,
  absences,
  lates,
  selectedAbsenceIds = [],
  days,
  today,
  onClose,
  onCreated,
  onConflict,
}: {
  type: PenaltyType;
  // Faltas pendientes del empleado (null si no tiene)
  absences: IAbsenceCandidate | null;
  // Retardos del periodo listo para penalizar (null si no tiene)
  lates: ILateCandidate | null;
  selectedAbsenceIds?: string[];
  // Días de castigo que pide la configuración (null si no se pudo leer)
  days: number | null;
  today: string;
  onClose: () => void;
  onCreated: (penalty: IPenalty) => void;
  // 409: una falta, retardo o día ya está en otra penalización, o una falta tiene acta abierta
  onConflict: (response: ActionResponse<unknown>) => Promise<void>;
}) {
  const employee = absences?.employee ?? lates?.employee;
  const required = lates?.ready ? lates.required : null;
  const methods = useZodForm(penaltySchema(days, required), {
    defaultValues: {
      type: initialType,
      absenceIds: selectedAbsenceIds,
      lateDates: lates?.suggested ?? [],
      days: [],
      reason: "",
      notes: "",
    },
  });
  const showError = useActionError(methods.setError);
  const type = useWatch({ control: methods.control, name: "type" });

  const onSubmit = async (values: PenaltySchemaType) => {
    if (!employee) return;
    if (!(await modalConfirm("A cada firmante le llega un aviso para firmar. Cuenta desde que se crea.", { title: "¿Crear la penalización?", confirmText: "Crear" }))) {
      return false;
    }
    const res = await withLoading(
      createPenalty({
        employeeId: employee.id,
        type: values.type,
        ...(values.type === "absences" ? { absenceIds: values.absenceIds } : { lateDates: values.lateDates }),
        days: values.days,
        reason: values.reason || null,
        notes: values.notes || null,
      }),
      "Creando penalización...",
    );
    if (res.success && res.data) {
      onClose();
      onCreated(res.data);
      return;
    }
    if (res.status === 409) {
      onClose();
      await onConflict(res);
      return;
    }
    // 400 en absenceIds, lateDates o days va al campo; sin campo (falta configurar Aprobadores) sale en un modal
    await showError(res);
    return false;
  };

  if (!employee) return null;

  return (
    <FormDialog title={`Crear penalización · #${employee.employeeNumber} ${employee.name}`} onClose={onClose} wide>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldRadio<PenaltySchemaInput>
          name="type"
          label="Tipo *"
          orientation="horizontal"
          options={[
            { value: "absences", label: PENALTY_TYPE_LABELS.absences, disabled: !absences?.absences.length },
            { value: "lates", label: PENALTY_TYPE_LABELS.lates, disabled: !lates?.ready },
          ]}
        />

        <div className="grid gap-x-6 md:grid-cols-2">
          <div>
            <ConditionalRender cond={type === "absences"}>
              <FieldChoice<PenaltySchemaInput>
                name="absenceIds"
                label="Faltas *"
                options={(absences?.absences ?? []).map((absence) => ({ value: absence.id, label: formatShortDate(absence.date) }))}
              />
            </ConditionalRender>
            <ConditionalRender cond={type === "lates" && !!lates}>
              <FieldChoice<PenaltySchemaInput>
                name="lateDates"
                label="Retardos *"
                hint={lates ? `Periodo ${periodText(lates.period)} · exactamente ${latesText(lates.required)}` : undefined}
                options={(lates?.dates ?? []).map((date) => ({ value: date, label: formatShortDate(date) }))}
              />
            </ConditionalRender>
          </div>
          <FieldDays<PenaltySchemaInput>
            name="days"
            label="Días de castigo *"
            info={DAYS_INFO}
            hint={days ? `Elige ${days} ${days === 1 ? "día" : "días"}` : undefined}
            min={today}
            max={days ?? 30}
          />
        </div>

        <FieldText<PenaltySchemaInput> name="reason" label="Motivo" placeholder={REASON_PLACEHOLDER} maxLength={500} />
        <FieldTextarea<PenaltySchemaInput> name="notes" label="Observaciones" maxLength={1000} rows={2} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Crear penalización</button>
      </FormLayout>
    </FormDialog>
  );
}
