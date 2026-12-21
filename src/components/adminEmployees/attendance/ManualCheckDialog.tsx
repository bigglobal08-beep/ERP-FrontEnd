"use client";

import toast from "react-hot-toast";
import { addManualCheck } from "@/app/actions/attendance-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import InfoTip from "@/components/ui/form/InfoTip";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { ABSENCE_CANCELLED_TOAST, todayIn, zonedIso, type IAttendanceDay } from "@/lib/adminEmployees/attendance";
import { timezoneLabel, timezoneShortLabel, type IEmployeeRef } from "@/lib/adminEmployees/interface";
import { manualCheckSchema, type ManualCheckSchemaInput, type ManualCheckSchemaType } from "@/schemas/attendance.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";

/**
 * Checada manual de RH. La hora capturada se interpreta en `timeZone` y se manda como ISO con esa zona (no la del
 * navegador). Desde un día (`day`) va con su empleado, su fecha y la zona con que se calculó ese día; desde la
 * lista, con la zona de la empresa. Responde el día ya reclasificado.
 */
export default function ManualCheckDialog({
  timeZone,
  day,
  onClose,
  onDone,
}: {
  timeZone: string;
  day?: { employee: IEmployeeRef; date: string } | null;
  onClose: () => void;
  onDone: (day: IAttendanceDay) => void;
}) {
  const methods = useZodForm(manualCheckSchema, {
    defaultValues: {
      employeeId: day?.employee.id ?? (null as unknown as string),
      date: day?.date ?? todayIn(timeZone),
      time: "",
      reason: "",
    },
  });
  // timestamp del back = la hora capturada
  const showError = useActionError(methods.setError, (field) => (field === "timestamp" ? "time" : field));

  const onSubmit = async (values: ManualCheckSchemaType) => {
    const ok = await modalConfirm("¿Seguro que quieres agregar esta checada?");
    if (!ok) return false;
    const res = await withLoading(
      addManualCheck({
        employeeId: values.employeeId,
        timestamp: zonedIso(values.date, values.time, timeZone),
        reason: values.reason,
      }),
      "Agregando checada...",
    );
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    toast.success(res.message);
    toast(ABSENCE_CANCELLED_TOAST);
    onDone(res.data);
  };

  return (
    <FormDialog title="Agregar checada" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="text-base-content/70 mb-2 flex items-start gap-1 text-sm">
          La checada va al día de su turno y el día se vuelve a clasificar.
          <InfoTip text="La checada va al día de su turno y el día se vuelve a clasificar. No se pueden agregar checadas en periodos con la prenómina cerrada." />
        </p>
        {/* Desde un día el empleado ya está elegido (fieldset: así el valor sí se manda) */}
        <fieldset disabled={!!day} className="min-w-0">
          <FieldMany2one<ManualCheckSchemaInput>
            name="employeeId"
            label="Empleado *"
            options={day ? [toEmployeeOption(day.employee)] : []}
            loadOptions={day ? undefined : searchEmployeeOptions}
            placeholder="Buscar por nombre o número"
          />
        </fieldset>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <FieldDate<ManualCheckSchemaInput> name="date" label="Fecha *" max={todayIn(timeZone)} />
          <FieldText<ManualCheckSchemaInput>
            name="time"
            label="Hora *"
            type="time"
            hint={day ? `Hora de ${timezoneShortLabel(timeZone)}` : `Hora de la empresa: ${timezoneLabel(timeZone)}`}
            info={
              day
                ? "Se toma en la zona con que se calculó este día (la de la sucursal del empleado)."
                : "Se toma en la zona de la empresa. Si el empleado es de una sucursal con otra zona, agrégala desde su día en la lista."
            }
          />
        </div>
        <FieldTextarea<ManualCheckSchemaInput> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">
          Agregar
        </button>
      </FormLayout>
    </FormDialog>
  );
}
