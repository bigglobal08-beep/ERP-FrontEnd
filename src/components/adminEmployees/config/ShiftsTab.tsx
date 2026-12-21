"use client";

import { CalendarClock, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { createShift, updateShift } from "@/app/actions/employee-settings-actions";
import { ScheduleDaysFields, ScheduleDaysView } from "@/components/adminEmployees/schedules/ScheduleDays";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatShortDate, WEEK_DAY_NAMES, type IShift, type ShiftUpdateInput } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import {
  mapShiftDayField,
  shiftSchema,
  toShiftDayInputs,
  toShiftInput,
  toShiftValues,
  type ShiftSchemaInput,
  type ShiftSchemaType,
} from "@/schemas/employee-settings.schema";

type Values = ShiftSchemaInput;

const FROM_INFO =
  "Cambia el horario de todos los que siguen este turno desde esa fecha. Lo anterior no cambia. Los empleados con horario personalizado no cambian.";

const sameDays = (a: ShiftSchemaInput["days"], b: ShiftSchemaInput["days"]) =>
  JSON.stringify(toShiftDayInputs(a)) === JSON.stringify(toShiftDayInputs(b));

function ShiftDialog({ shift, today, onClose }: { shift: IShift | null; today: string; onClose: () => void }) {
  const router = useRouter();
  const initial = toShiftValues(shift);
  // Al editar, "desde" empieza en hoy (solo se pide si cambian los días)
  const methods = useZodForm(shiftSchema, { defaultValues: { ...initial, from: shift ? today : null } });
  const showError = useActionError(methods.setError, mapShiftDayField);
  const days = useWatch({ control: methods.control, name: "days" });
  const daysChanged = !!shift && !sameDays(days ?? [], initial.days);

  const onSubmit = async (values: ShiftSchemaType) => {
    let body: ShiftUpdateInput = toShiftInput(values);
    if (shift) {
      // Solo lo que cambió: cambiar el nombre o archivar no pide fecha
      body = {};
      if (values.name !== shift.name) body.name = values.name;
      if (values.active !== shift.active) body.active = values.active;
      if (daysChanged) {
        if (!values.from || values.from < today) {
          methods.setError("from", {
            type: "manual",
            message: values.from
              ? "El cambio de horario aplica de hoy en adelante"
              : "Indica desde qué fecha aplica el horario nuevo",
          });
          return false;
        }
        body.days = toShiftDayInputs(values.days);
        body.from = values.from;
      }
      if (!Object.keys(body).length) {
        onClose();
        return;
      }
    }
    const confirmed = await modalConfirm(
      shift ? "¿Seguro que quieres guardar el turno?" : "¿Seguro que quieres crear este turno?",
    );
    if (!confirmed) return false;
    const res = await withLoading(shift ? updateShift(shift.id, body) : createShift(toShiftInput(values)), "Guardando turno...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={shift ? "Editar turno" : "Nuevo turno"} onClose={onClose} wide="xl">
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false} className="flex flex-col gap-4">
        <FormGroup md={2}>
          <FieldText<Values>
            name="name"
            label="Nombre *"
            maxLength={60}
            info="Nombre con el que se asigna el turno a los empleados (ej. Matutino, Nocturno)."
          />
          <ConditionalRender cond={!!shift}>
            <FieldBoolean<Values>
              name="active"
              label="Turno activo"
              variant="toggle"
              info="Archivado: ya no se puede asignar a empleados nuevos."
            />
          </ConditionalRender>
        </FormGroup>

        <ConditionalRender cond={!!shift?.upcoming?.length}>
          <div role="alert" className="alert alert-info alert-soft text-sm">
            <CalendarClock className="size-4" aria-hidden="true" />
            <span>
              Este turno tiene un cambio programado desde el {formatShortDate(shift?.upcoming?.[0]?.from)}. Si guardas otro cambio
              de días, los cambios programados desde esa fecha en adelante se reemplazan.
            </span>
          </div>
        </ConditionalRender>

        <ScheduleDaysFields<Values> name="days" />

        <ConditionalRender cond={daysChanged}>
          <FormGroup md={3}>
            <FieldDate<Values> name="from" label="¿Desde cuándo aplica? *" min={today} info={FROM_INFO} />
          </FormGroup>
        </ConditionalRender>

        <button type="submit" className="btn btn-neutral btn-sm self-end min-w-28">
          Guardar
        </button>
      </FormLayout>
    </FormDialog>
  );
}

/** Cambios programados del turno, en solo lectura. Cancelarlos = guardar el horario actual desde hoy. */
function UpcomingDialog({
  shift,
  today,
  canUpdate,
  onClose,
}: {
  shift: IShift;
  today: string;
  canUpdate: boolean;
  onClose: () => void;
}) {
  const router = useRouter();

  const cancel = async () => {
    const ok = await modalConfirm(`"${shift.name}" se queda con su horario actual y se descartan los cambios programados.`, {
      title: "¿Cancelar el cambio programado?",
      confirmText: "Cancelar cambio",
    });
    if (!ok) return;
    const days = toShiftDayInputs(toShiftValues(shift).days);
    const res = await withLoading(updateShift(shift.id, { days, from: today }), "Guardando...");
    if (!res.success) return modalError(res.message);
    onClose();
    await modalSuccess("Cambio programado cancelado");
    router.refresh();
  };

  return (
    <FormDialog title={`Cambio programado: ${shift.name}`} onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        {(shift.upcoming ?? []).map((change) => (
          <ScheduleDaysView key={change.from} days={change.days} title={`Desde el ${formatShortDate(change.from)}`} />
        ))}
        <ConditionalRender cond={canUpdate}>
          <button type="button" className="btn btn-sm self-end" onClick={cancel}>
            Cancelar cambio programado
          </button>
        </ConditionalRender>
      </div>
    </FormDialog>
  );
}

export default function ShiftsTab({
  shifts,
  today,
  canCreate,
  canUpdate,
}: {
  shifts: ActionResponse<IShift[]>;
  // Hoy en la zona de la empresa (YYYY-MM-DD): mínimo de "¿Desde cuándo aplica?"
  today: string;
  canCreate: boolean;
  canUpdate: boolean;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IShift | null | undefined>(undefined);
  const [upcoming, setUpcoming] = useState<IShift | null>(null);
  const list = shifts.data ?? [];

  // Archivar = active false (los turnos no se eliminan)
  const toggleActive = async (shift: IShift) => {
    const ok = await modalConfirm(
      shift.active ? `"${shift.name}" ya no se podrá asignar.` : `"${shift.name}" se podrá asignar de nuevo.`,
      {
        title: shift.active ? "¿Archivar el turno?" : "¿Reactivar el turno?",
        confirmText: shift.active ? "Archivar" : "Reactivar",
      },
    );
    if (!ok) return;
    const res = await withLoading(updateShift(shift.id, { active: !shift.active }), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <section>
      {canCreate && (
        <div className="mb-3 flex justify-end">
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog(null)}>
            <Plus className="size-4" />
            Nuevo turno
          </button>
        </div>
      )}

      {!shifts.success ? (
        <StateMessage variant="error" message={shifts.message} />
      ) : !list.length ? (
        <StateMessage message="Todavía no hay turnos." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Días</th>
                <th className="text-right">Horas por semana</th>
                <th>Activo</th>
                {canUpdate && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {list.map((shift) => {
                const night = shift.days.some((day) => day.crossesMidnight);
                const next = shift.upcoming?.[0];
                return (
                  <tr key={shift.id} className="hover:bg-base-200">
                    <td className="font-medium">
                      {shift.name}
                      {night && <span className="badge badge-secondary badge-soft badge-xs ml-2">Nocturno</span>}
                      {next && (
                        <button
                          type="button"
                          className="badge badge-info badge-soft badge-xs ml-2 cursor-pointer whitespace-nowrap"
                          title="Ver el horario programado"
                          onClick={() => setUpcoming(shift)}
                        >
                          Cambio programado desde el {formatShortDate(next.from)}
                        </button>
                      )}
                    </td>
                    <td className="text-base-content/70 whitespace-nowrap">
                      {shift.days
                        .filter((day) => day.works)
                        .map((day) => WEEK_DAY_NAMES[day.day].slice(0, 2))
                        .join(" · ")}
                    </td>
                    <td className="text-right">{shift.weeklyHours}</td>
                    <td>
                      <input
                        type="checkbox"
                        className="toggle toggle-sm toggle-success"
                        checked={shift.active}
                        disabled={!canUpdate}
                        aria-label={`${shift.name} activo`}
                        onChange={() => toggleActive(shift)}
                      />
                    </td>
                    {canUpdate && (
                      <td>
                        <button
                          type="button"
                          aria-label={`Editar ${shift.name}`}
                          className="btn btn-ghost btn-xs btn-square"
                          onClick={() => setDialog(shift)}
                        >
                          <Pencil className="size-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {dialog !== undefined && <ShiftDialog shift={dialog} today={today} onClose={() => setDialog(undefined)} />}
      {upcoming && <UpcomingDialog shift={upcoming} today={today} canUpdate={canUpdate} onClose={() => setUpcoming(null)} />}
    </section>
  );
}
