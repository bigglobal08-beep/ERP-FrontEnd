"use client";

import { get, useFormContext, useWatch, type FieldValues, type Path } from "react-hook-form";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldRadio from "@/components/ui/form/FieldRadio";
import type { IShiftDayInput } from "@/lib/adminEmployees/interface";
import { toShiftDayValues } from "@/schemas/employee-settings.schema";
import { SCHEDULE_MODE_OPTIONS, type ScheduleMode } from "@/schemas/employee.schema";
import { ScheduleDaysFields, ScheduleDaysView } from "./ScheduleDays";

/** Turno para elegir. days solo si el usuario puede ver la Configuración (GET /shifts); sin él, solo el nombre. */
export interface ScheduleShiftOption {
  id: string;
  name: string;
  days?: IShiftDayInput[];
  // Archivado: solo aparece si el empleado ya lo seguía
  archived?: boolean;
}

/**
 * Horario de un empleado: sigue un turno (cambia si se edita el turno) o personalizado (solo suyo). El formulario
 * lleva scheduleMode, shiftId y el arreglo de días en `daysName`.
 */
export default function SchedulePicker<T extends FieldValues = FieldValues>({
  shifts,
  daysName,
}: {
  shifts: ScheduleShiftOption[];
  daysName: Path<T>;
}) {
  const { control, setValue, formState } = useFormContext<T>();
  const [mode, shiftId] = useWatch({ control, name: ["scheduleMode", "shiftId"] as Path<T>[] }) as unknown as [
    ScheduleMode,
    string | null,
  ];
  const selected = shifts.find((shift) => shift.id === shiftId);
  const withDays = shifts.filter((shift) => shift.days?.length && !shift.archived);
  const options: Many2oneOption[] = shifts.map((shift) => ({
    value: shift.id,
    label: shift.archived ? `${shift.name} (archivado)` : shift.name,
  }));
  const shiftError = (get(formState.errors, "shiftId") as { message?: string } | undefined)?.message;

  // Llena la tabla con los días de un turno para ajustarla
  const startFrom = (id: string) => {
    const shift = withDays.find((item) => item.id === id);
    if (shift?.days)
      setValue(daysName, toShiftDayValues(shift.days) as never, { shouldDirty: true, shouldValidate: formState.isSubmitted });
  };

  return (
    <div className="flex flex-col gap-4">
      <FieldRadio<T>
        name={"scheduleMode" as Path<T>}
        label="Tipo de horario *"
        options={SCHEDULE_MODE_OPTIONS}
        variant="buttons"
        orientation="horizontal"
        info="Turno: sigue el turno del catálogo; si se edita el turno, su horario cambia. Personalizado: horario solo de este empleado, no afecta a nadie más."
      />

      {mode === "custom" ? (
        <>
          {withDays.length > 0 && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <span>Partir de un turno</span>
              <select
                className="select select-sm w-56"
                value=""
                onChange={(event) => startFrom(event.target.value)}
                aria-label="Partir de un turno"
              >
                <option value="">Elige un turno…</option>
                {withDays.map((shift) => (
                  <option key={shift.id} value={shift.id}>
                    {shift.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <ScheduleDaysFields<T> name={daysName} title="Horario personalizado" copy />
          {shiftError && <p className="text-error text-sm">{shiftError}</p>}
        </>
      ) : (
        <>
          <div className="max-w-md">
            <FieldMany2one<T> name={"shiftId" as Path<T>} label="Turno *" options={options} placeholder="Elige el turno..." />
          </div>
          {selected?.days && <ScheduleDaysView days={selected.days} title={`Horario de ${selected.name}`} />}
        </>
      )}
    </div>
  );
}
