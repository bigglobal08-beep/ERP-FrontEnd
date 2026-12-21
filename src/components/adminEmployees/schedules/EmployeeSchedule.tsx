"use client";

import { CalendarClock, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelEmployeeScheduleChange, setEmployeeSchedule } from "@/app/actions/employees-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatShortDate, type IEmployee, type IEmployeeSchedule } from "@/lib/adminEmployees/interface";
import { mapShiftDayField, toShiftDayValues } from "@/schemas/employee-settings.schema";
import {
  scheduleChangeSchema,
  toScheduleChangeInput,
  type ScheduleChangeSchemaInput,
  type ScheduleChangeSchemaType,
} from "@/schemas/employee.schema";
import { ScheduleDaysView } from "./ScheduleDays";
import SchedulePicker, { type ScheduleShiftOption } from "./SchedulePicker";

type Values = ScheduleChangeSchemaInput;

export const NO_SCHEDULE_TEXT = "no genera faltas ni cuenta en prenómina, vales ni bonos hasta que se le asigne uno.";

/** "Turno Oficina" o "Horario personalizado". */
const scheduleLabel = (schedule: IEmployeeSchedule) =>
  schedule.custom ? "Horario personalizado" : `Turno ${schedule.shift?.name ?? "(sin nombre)"}`;

/** Día anterior a una fecha YYYY-MM-DD (fin de un tramo del historial). */
const dayBefore = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
};

/** Activos más el que ya sigue el empleado aunque esté archivado (el back lo deja conservar). */
function withCurrentShift(shifts: ScheduleShiftOption[], current: IEmployeeSchedule | null | undefined): ScheduleShiftOption[] {
  const shift = current && !current.custom ? current.shift : null;
  if (!shift || shifts.some((item) => item.id === shift.id)) return shifts;
  return [...shifts, { id: shift.id, name: shift.name, days: current?.days, archived: true }];
}

function ScheduleChangeDialog({
  employee,
  shifts,
  today,
  onClose,
}: {
  employee: IEmployee;
  shifts: ScheduleShiftOption[];
  today: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const current = employee.schedule ?? null;
  // "Personalizado" parte del horario vigente
  const methods = useZodForm(scheduleChangeSchema(today), {
    defaultValues: {
      from: today,
      scheduleMode: current?.custom ? "custom" : "shift",
      shiftId: current?.custom ? null : (current?.shiftId ?? null),
      days: toShiftDayValues(current?.days),
    },
  });
  const showError = useActionError(methods.setError, mapShiftDayField);

  const onSubmit = async (values: ScheduleChangeSchemaType) => {
    const when = values.from === today ? "desde hoy" : `desde el ${formatShortDate(values.from)}`;
    if (
      !(await modalConfirm(`El horario nuevo de ${employee.fullName} aplica ${when}. Lo anterior no cambia.`, {
        title: "¿Cambiar el horario?",
      }))
    ) {
      return false;
    }
    const res = await withLoading(setEmployeeSchedule(employee.id, toScheduleChangeInput(values)), "Guardando horario...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title="Cambiar horario" onClose={onClose} wide="xl">
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false} className="flex flex-col gap-4">
        <div className="max-w-xs">
          <FieldDate<Values>
            name="from"
            label="¿Desde cuándo? *"
            min={today}
            info="Lo anterior no cambia. Si es hoy y ya checó, el día de hoy se recalcula con el horario nuevo."
          />
        </div>
        <SchedulePicker<Values> shifts={withCurrentShift(shifts, current)} daysName="days" />
        <button type="submit" className="btn btn-neutral btn-sm self-end min-w-28">
          Guardar
        </button>
      </FormLayout>
    </FormDialog>
  );
}

/**
 * Horario del empleado en su ficha: el vigente, los cambios programados (se pueden cancelar) y el historial. El
 * horario se cambia aquí y no en el formulario general.
 */
export default function EmployeeSchedule({
  employee,
  shifts,
  today,
  canEdit,
}: {
  employee: IEmployee;
  shifts: ScheduleShiftOption[];
  // Hoy en la zona de la empresa (YYYY-MM-DD)
  today: string;
  // Puede editar el campo Horario
  canEdit: boolean;
}) {
  const router = useRouter();
  const [changing, setChanging] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const current = employee.schedule ?? null;
  const list = employee.schedules ?? [];
  const index = current ? list.findIndex((item) => item.from === current.from) : -1;
  // Después del vigente van los programados; antes, el historial (el más reciente primero)
  const upcoming = index >= 0 ? list.slice(index + 1) : list.filter((item) => item.from > today);
  const history = index > 0 ? list.slice(0, index).reverse() : [];

  const cancel = async (item: IEmployeeSchedule) => {
    const ok = await modalConfirm(`Se cancela el cambio a ${scheduleLabel(item)} del ${formatShortDate(item.from)}.`, {
      title: "¿Cancelar el cambio programado?",
      confirmText: "Cancelar cambio",
    });
    if (!ok) return;
    const res = await withLoading(cancelEmployeeScheduleChange(employee.id, item.from), "Cancelando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>
            {current ? (
              <>
                {current.custom ? (
                  <strong>Horario personalizado</strong>
                ) : (
                  <>
                    Sigue el turno <strong>{current.shift?.name ?? "(sin nombre)"}</strong>
                  </>
                )}
                <span className="text-base-content/70"> desde el {formatShortDate(current.from)}</span>
              </>
            ) : (
              <strong>Sin horario</strong>
            )}
          </p>
          <ConditionalRender cond={canEdit}>
            <button type="button" className="btn btn-neutral btn-sm" onClick={() => setChanging(true)}>
              <CalendarClock className="size-4" aria-hidden="true" />
              Cambiar horario
            </button>
          </ConditionalRender>
        </div>
        {current ? (
          <ScheduleDaysView days={current.days} title="Horario vigente" />
        ) : (
          <div role="alert" className="alert alert-warning alert-soft text-sm">
            <TriangleAlert className="size-4" aria-hidden="true" />
            <span>Este empleado no tiene horario: {NO_SCHEDULE_TEXT}</span>
          </div>
        )}
      </div>

      <ConditionalRender cond={upcoming.length > 0}>
        <div>
          <h3 className="border-base-300 mb-2 border-b pb-1 text-base font-semibold">Cambios programados</h3>
          <ul className="flex flex-col gap-2">
            {upcoming.map((item) => (
              <li key={item.from} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Desde el {formatShortDate(item.from)}: <strong>{scheduleLabel(item)}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    aria-expanded={open === item.from}
                    onClick={() => setOpen(open === item.from ? null : item.from)}
                  >
                    {open === item.from ? "Ocultar" : "Ver"}
                  </button>
                  <ConditionalRender cond={canEdit}>
                    <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => cancel(item)}>
                      Cancelar
                    </button>
                  </ConditionalRender>
                </div>
                {open === item.from && <ScheduleDaysView days={item.days} title={scheduleLabel(item)} />}
              </li>
            ))}
          </ul>
        </div>
      </ConditionalRender>

      <ConditionalRender cond={history.length > 0}>
        <details className="collapse-arrow border-base-300 collapse border">
          <summary className="collapse-title text-base font-semibold">Historial ({history.length})</summary>
          <div className="collapse-content">
            <ul className="flex flex-col gap-1 text-sm">
              {history.map((item, position) => {
                // El tramo termina un día antes del siguiente (el vigente, o el más reciente del historial)
                const next = position === 0 ? current : history[position - 1];
                return (
                  <li key={item.from}>
                    Del {formatShortDate(item.from)} al {next ? formatShortDate(dayBefore(next.from)) : "-"}:{" "}
                    <strong>{scheduleLabel(item)}</strong>
                  </li>
                );
              })}
            </ul>
          </div>
        </details>
      </ConditionalRender>

      {changing && <ScheduleChangeDialog employee={employee} shifts={shifts} today={today} onClose={() => setChanging(false)} />}
    </section>
  );
}
