"use client";

import FieldRestricted from "./FieldRestricted";
import { useFormContext, useWatch, type FieldPath, type FieldValues } from "react-hook-form";
import FieldBoolean from "./FieldBoolean";
import FieldText from "./FieldText";
import InfoTip from "./InfoTip";

export const WEEK_DAY_LABELS: Record<string, string> = {
  mon: "Lunes",
  tue: "Martes",
  wed: "Miércoles",
  thu: "Jueves",
  fri: "Viernes",
  sat: "Sábado",
  sun: "Domingo",
};

/** Un día del horario: cerrado o con hora de apertura y cierre ("HH:mm"). */
export type ScheduleDayValue = { day: string; closed: boolean; open: string; close: string };

// Horario semanal (lunes a domingo): por día, Cerrado o la hora en que abre y cierra. `name` es el arreglo de
// 7 días en el formulario. Un día cerrado bloquea sus horas. Sus reglas viven en schemas/schedule.schema.ts.
function FieldScheduleFields<TFieldValues extends FieldValues = FieldValues>({
  name,
  label = "Horario",
  hint,
  info,
}: {
  name: FieldPath<TFieldValues>;
  label?: string;
  hint?: string;
  // Explicación del campo: ícono de ayuda junto al label
  info?: string;
}) {
  const { control } = useFormContext<TFieldValues>();
  const days = (useWatch({ control, name }) ?? []) as ScheduleDayValue[];
  const field = (index: number, key: keyof ScheduleDayValue) => `${name}.${index}.${key}` as FieldPath<TFieldValues>;

  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className="inline-flex items-center gap-1 text-sm font-medium">
          {label}
          {info && <InfoTip text={info} />}
        </p>
        {hint && <p className="text-base-content/60 text-xs">{hint}</p>}
      </div>
      <div className="overflow-x-auto">
        <table className="table table-sm w-auto">
          <thead>
            <tr>
              <th>Día</th>
              <th>Cerrado</th>
              <th>Abre</th>
              <th>Cierra</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day, index) => (
              <tr key={day.day}>
                <td className="font-medium whitespace-nowrap">{WEEK_DAY_LABELS[day.day] ?? day.day}</td>
                <td>
                  <FieldBoolean<TFieldValues> name={field(index, "closed")} label="" />
                </td>
                <td>
                  <fieldset disabled={day.closed} className="min-w-0">
                    <FieldText<TFieldValues> name={field(index, "open")} type="time" className="w-32" aria-label={`Abre el ${WEEK_DAY_LABELS[day.day]}`} />
                  </fieldset>
                </td>
                <td>
                  <fieldset disabled={day.closed} className="min-w-0">
                    <FieldText<TFieldValues> name={field(index, "close")} type="time" className="w-32" aria-label={`Cierra el ${WEEK_DAY_LABELS[day.day]}`} />
                  </fieldset>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function FieldSchedule<TFieldValues extends FieldValues = FieldValues>(props: Parameters<typeof FieldScheduleFields<TFieldValues>>[0]) {
  return (
    <FieldRestricted name={props.name}>
      <FieldScheduleFields<TFieldValues> {...props} />
    </FieldRestricted>
  );
}
