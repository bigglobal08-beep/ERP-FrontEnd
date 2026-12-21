"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { get, useFormContext, useWatch, type FieldValues, type Path } from "react-hook-form";
import FieldText from "@/components/ui/form/FieldText";
import InfoTip from "@/components/ui/form/InfoTip";
import { WEEK_DAY_NAMES, WEEK_DAYS, type IShiftDayInput, type WeekDay } from "@/lib/adminEmployees/interface";
import { shiftDayInfo, toShiftDayValues, type ShiftDayValues } from "@/schemas/employee-settings.schema";

const NIGHT_INFO =
  "Si la salida es más temprano que la entrada, el horario cruza la medianoche (nocturno) y termina al día siguiente.";

export const hoursText = (minutes: number) => `${Number((minutes / 60).toFixed(2))} h`;

const weeklyMinutes = (days: ShiftDayValues[]) => days.reduce((total, day) => total + (shiftDayInfo(day)?.minutes ?? 0), 0);

function Header({ title, minutes }: { title: string; minutes: number }) {
  return (
    <header className="border-base-300 mb-1 flex flex-wrap items-baseline justify-between gap-2 border-b pb-1">
      <h3 className="text-base font-semibold">{title}</h3>
      <span className="text-base-content/70 text-sm">Total: {hoursText(minutes)} por semana</span>
    </header>
  );
}

/** Fila para copiar el horario de un día a otros: se pinta dentro de la tabla para que no la recorte el scroll. */
function CopyRow({
  source,
  days,
  onCopy,
  onCancel,
}: {
  source: ShiftDayValues;
  days: ShiftDayValues[];
  onCopy: (targets: WeekDay[]) => void;
  onCancel: () => void;
}) {
  const [targets, setTargets] = useState<WeekDay[]>([]);
  const toggle = (day: WeekDay) =>
    setTargets((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day]));
  const others = days.filter((day) => day.day !== source.day);

  return (
    <tr className="bg-base-200">
      <td colSpan={9}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="text-sm font-medium">
            Copiar entrada, salida y comida del {WEEK_DAY_NAMES[source.day].toLowerCase()} a:
          </span>
          {others.map((day) => (
            <label key={day.day} className="flex cursor-pointer items-center gap-1 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-xs"
                checked={targets.includes(day.day)}
                onChange={() => toggle(day.day)}
              />
              {WEEK_DAY_NAMES[day.day]}
            </label>
          ))}
          <span className="ml-auto flex gap-2">
            <button type="button" className="btn btn-ghost btn-xs" onClick={onCancel}>
              Cancelar
            </button>
            <button type="button" className="btn btn-neutral btn-xs" disabled={!targets.length} onClick={() => onCopy(targets)}>
              Copiar
            </button>
          </span>
        </div>
      </td>
    </tr>
  );
}

/**
 * Los 7 días de un horario, editables (la tabla del modal de turno). `name` es el arreglo de días en el formulario.
 * Con `copy`, cada día tiene "Copiar a…" para capturar rápido horarios distintos por día.
 */
export function ScheduleDaysFields<T extends FieldValues = FieldValues>({
  name,
  title = "Días",
  copy = false,
}: {
  name: Path<T>;
  title?: string;
  copy?: boolean;
}) {
  const { control, register, setValue, formState } = useFormContext<T>();
  const days = (useWatch({ control, name }) ?? []) as ShiftDayValues[];
  const [copying, setCopying] = useState<number | null>(null);
  const error = get(formState.errors, name) as { message?: string; root?: { message?: string } } | undefined;
  const message: string | undefined = error?.message ?? error?.root?.message;
  const path = (index: number, field: keyof ShiftDayValues) => `${name}.${index}.${field}` as Path<T>;

  const copyTo = (source: ShiftDayValues, targets: WeekDay[]) => {
    days.forEach((day, index) => {
      if (!targets.includes(day.day)) return;
      setValue(`${name}.${index}` as Path<T>, { ...source, works: true, day: day.day } as never, {
        shouldDirty: true,
        shouldValidate: formState.isSubmitted,
      });
    });
    setCopying(null);
  };

  return (
    <section>
      <Header title={title} minutes={weeklyMinutes(days)} />
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Día</th>
              <th>
                <span className="inline-flex items-center gap-1">
                  Trabaja
                  <InfoTip text="Apagado: ese día es de descanso." />
                </span>
              </th>
              <th>Entrada</th>
              <th>
                <span className="inline-flex items-center gap-1">
                  Salida
                  <InfoTip text={NIGHT_INFO} />
                </span>
              </th>
              <th>
                <span className="inline-flex items-center gap-1">
                  Comida
                  <InfoTip text="Opcional. Debe quedar dentro del horario. Las horas del día se cuentan sin la comida." />
                </span>
              </th>
              <th>Inicio</th>
              <th>Fin</th>
              <th className="text-right">Horas</th>
              {copy && <th className="w-10" />}
            </tr>
          </thead>
          <tbody>
            {days.map((day, index) => {
              const info = shiftDayInfo(day);
              const dayName = WEEK_DAY_NAMES[day.day];
              return [
                <tr key={day.day}>
                  <td className="font-medium whitespace-nowrap">{dayName}</td>
                  <td>
                    {/* Casillas sin etiqueta visible: el día ya está en la primera columna */}
                    <input
                      type="checkbox"
                      className="toggle toggle-sm"
                      aria-label={`Trabaja el ${dayName}`}
                      {...register(path(index, "works"))}
                    />
                  </td>
                  {day.works ? (
                    <>
                      <td className="min-w-40">
                        <FieldText<T> name={path(index, "start")} type="time" aria-label={`Entrada del ${dayName}`} />
                      </td>
                      <td className="min-w-40">
                        <FieldText<T> name={path(index, "end")} type="time" aria-label={`Salida del ${dayName}`} />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="checkbox checkbox-sm"
                          aria-label={`Comida el ${dayName}`}
                          {...register(path(index, "hasLunch"))}
                        />
                      </td>
                      {day.hasLunch ? (
                        <>
                          <td className="min-w-40">
                            <FieldText<T>
                              name={path(index, "lunchStart")}
                              type="time"
                              aria-label={`Inicio de comida del ${dayName}`}
                            />
                          </td>
                          <td className="min-w-40">
                            <FieldText<T>
                              name={path(index, "lunchEnd")}
                              type="time"
                              aria-label={`Fin de comida del ${dayName}`}
                            />
                          </td>
                        </>
                      ) : (
                        <td colSpan={2} className="text-base-content/50 text-xs">
                          Sin comida
                        </td>
                      )}
                      <td className="text-right whitespace-nowrap">
                        {info ? hoursText(info.minutes) : "—"}
                        {info?.crossesMidnight && (
                          <span className="badge badge-secondary badge-soft badge-xs ml-1">Nocturno</span>
                        )}
                      </td>
                    </>
                  ) : (
                    <td colSpan={6} className="text-base-content/50 text-xs">
                      Descansa
                    </td>
                  )}
                  {copy && (
                    <td>
                      {day.works && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs whitespace-nowrap"
                          aria-expanded={copying === index}
                          onClick={() => setCopying(copying === index ? null : index)}
                        >
                          <Copy className="size-3.5" aria-hidden="true" />
                          Copiar a…
                        </button>
                      )}
                    </td>
                  )}
                </tr>,
                copy && copying === index && (
                  <CopyRow
                    key={`${day.day}-copy`}
                    source={day}
                    days={days}
                    onCopy={(targets) => copyTo(day, targets)}
                    onCancel={() => setCopying(null)}
                  />
                ),
              ];
            })}
          </tbody>
        </table>
      </div>
      {message && <p className="text-error mt-1 text-sm">{message}</p>}
    </section>
  );
}

const range = (start: string | null, end: string | null) => `${start ?? "--:--"} a ${end ?? "--:--"}`;

/** Los 7 días de un horario en solo lectura, con el total por semana. */
export function ScheduleDaysView({ days, title = "Días" }: { days: IShiftDayInput[]; title?: string }) {
  const values = toShiftDayValues(days.length ? days : WEEK_DAYS_REST);
  return (
    <section>
      <Header title={title} minutes={weeklyMinutes(values)} />
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Día</th>
              <th>Horario</th>
              <th>Comida</th>
              <th className="text-right">Horas</th>
            </tr>
          </thead>
          <tbody>
            {values.map((day) => {
              const info = shiftDayInfo(day);
              return (
                <tr key={day.day}>
                  <td className="font-medium whitespace-nowrap">{WEEK_DAY_NAMES[day.day]}</td>
                  {day.works ? (
                    <>
                      <td className="whitespace-nowrap">
                        {range(day.start, day.end)}
                        {info?.crossesMidnight && (
                          <span className="badge badge-secondary badge-soft badge-xs ml-1">Nocturno</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        {day.hasLunch ? (
                          range(day.lunchStart, day.lunchEnd)
                        ) : (
                          <span className="text-base-content/50 text-xs">Sin comida</span>
                        )}
                      </td>
                      <td className="text-right whitespace-nowrap">{info ? hoursText(info.minutes) : "—"}</td>
                    </>
                  ) : (
                    <td colSpan={3} className="text-base-content/50 text-xs">
                      Descansa
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// Sin días (dato vacío): todos de descanso, en vez del horario de ejemplo del formulario
const WEEK_DAYS_REST: IShiftDayInput[] = WEEK_DAYS.map((day) => ({
  day,
  works: false,
  start: null,
  end: null,
  lunch: null,
}));
