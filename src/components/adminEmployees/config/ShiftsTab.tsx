"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { useWatch } from "react-hook-form";
import { createShift, updateShift } from "@/app/actions/employee-settings-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import InfoTip from "@/components/ui/form/InfoTip";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { WEEK_DAY_NAMES, type IShift, type IShiftTolerances } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import {
  shiftDayInfo,
  shiftSchema,
  toShiftInput,
  toShiftValues,
  type ShiftSchemaInput,
  type ShiftSchemaType,
} from "@/schemas/employee-settings.schema";

type Values = ShiftSchemaInput;

const NIGHT_INFO =
  "Si la salida es más temprano que la entrada, el turno cruza la medianoche (nocturno) y termina al día siguiente.";

const hours = (minutes: number) => `${Number((minutes / 60).toFixed(2))} h`;

function ShiftDialog({
  shift,
  defaultTolerances,
  onClose,
}: {
  shift: IShift | null;
  // Las de la pestaña Checador: punto de partida de las tolerancias propias
  defaultTolerances: IShiftTolerances;
  onClose: () => void;
}) {
  const router = useRouter();
  const methods = useZodForm(shiftSchema, { defaultValues: toShiftValues(shift, defaultTolerances) });
  const showError = useActionError(methods.setError);
  const [days, ownTolerances] = useWatch({ control: methods.control, name: ["days", "ownTolerances"] });
  const daysError = methods.formState.errors.days;
  const daysMessage = daysError?.message ?? daysError?.root?.message;
  const weeklyMinutes = (days ?? []).reduce((total, day) => total + (shiftDayInfo(day)?.minutes ?? 0), 0);

  const onSubmit = async (values: ShiftSchemaType) => {
    const confirmed = await modalConfirm(shift ? "¿Seguro que quieres guardar el turno?" : "¿Seguro que quieres crear este turno?");
    if (!confirmed) return false;
    const input = toShiftInput(values);
    const res = await withLoading(shift ? updateShift(shift.id, input) : createShift(input), "Guardando turno...");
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
          <FieldText<Values> name="name" label="Nombre *" maxLength={60} info="Nombre con el que se asigna el turno a los empleados (ej. Matutino, Nocturno)." />
          <ConditionalRender cond={!!shift}>
            <FieldBoolean<Values> name="active" label="Turno activo" variant="toggle" info="Archivado: ya no se puede asignar a empleados nuevos." />
          </ConditionalRender>
        </FormGroup>

        <section>
          <header className="border-base-300 mb-1 flex flex-wrap items-baseline justify-between gap-2 border-b pb-1">
            <h3 className="text-base font-semibold">Días</h3>
            <span className="text-base-content/70 text-sm">Total: {hours(weeklyMinutes)} por semana</span>
          </header>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Día</th>
                  <th>
                    <span className="inline-flex items-center gap-1">
                      Trabaja
                      <InfoTip text="Apagado: ese día es de descanso para este turno." />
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
                      <InfoTip text="Opcional. Debe quedar dentro del turno. Las horas del día se cuentan sin la comida." />
                    </span>
                  </th>
                  <th>Inicio</th>
                  <th>Fin</th>
                  <th className="text-right">Horas</th>
                </tr>
              </thead>
              <tbody>
                {(days ?? []).map((day, index) => {
                  const info = shiftDayInfo(day);
                  const name = WEEK_DAY_NAMES[day.day];
                  return (
                    <tr key={day.day}>
                      <td className="font-medium whitespace-nowrap">{name}</td>
                      <td>
                        {/* Casillas sin etiqueta visible: el día ya está en la primera columna */}
                        <input type="checkbox" className="toggle toggle-sm" aria-label={`Trabaja el ${name}`} {...methods.register(`days.${index}.works`)} />
                      </td>
                      {day.works ? (
                        <>
                          <td className="min-w-40">
                            <FieldText<Values> name={`days.${index}.start`} type="time" aria-label={`Entrada del ${name}`} />
                          </td>
                          <td className="min-w-40">
                            <FieldText<Values> name={`days.${index}.end`} type="time" aria-label={`Salida del ${name}`} />
                          </td>
                          <td>
                            <input type="checkbox" className="checkbox checkbox-sm" aria-label={`Comida el ${name}`} {...methods.register(`days.${index}.hasLunch`)} />
                          </td>
                          {day.hasLunch ? (
                            <>
                              <td className="min-w-40">
                                <FieldText<Values> name={`days.${index}.lunchStart`} type="time" aria-label={`Inicio de comida del ${name}`} />
                              </td>
                              <td className="min-w-40">
                                <FieldText<Values> name={`days.${index}.lunchEnd`} type="time" aria-label={`Fin de comida del ${name}`} />
                              </td>
                            </>
                          ) : (
                            <td colSpan={2} className="text-base-content/50 text-xs">Sin comida</td>
                          )}
                          <td className="text-right whitespace-nowrap">
                            {info ? hours(info.minutes) : "—"}
                            {info?.crossesMidnight && <span className="badge badge-secondary badge-soft badge-xs ml-1">Nocturno</span>}
                          </td>
                        </>
                      ) : (
                        <td colSpan={6} className="text-base-content/50 text-xs">Descansa</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {daysMessage && <p className="text-error mt-1 text-sm">{daysMessage}</p>}
        </section>

        <FormGroup md={3}>
          <FieldBoolean<Values>
            name="ownTolerances"
            label="Tolerancias propias"
            variant="toggle"
            info="Apagado: el turno usa la anticipación para bono y la tolerancia de retardo de la pestaña Checador. Encendido: este turno usa las suyas."
          />
          <ConditionalRender cond={!!ownTolerances}>
            <FieldNumber<Values> name="tolerances.bonusEarlyMinutes" label="Anticipación para bono (min) *" widget="integer" />
            <FieldNumber<Values> name="tolerances.lateToleranceMinutes" label="Tolerancia de retardo (min) *" widget="integer" />
          </ConditionalRender>
        </FormGroup>

        <button type="submit" className="btn btn-neutral btn-sm self-end min-w-28">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

export default function ShiftsTab({
  shifts,
  defaultTolerances,
  canCreate,
  canUpdate,
}: {
  shifts: ActionResponse<IShift[]>;
  defaultTolerances: IShiftTolerances;
  canCreate: boolean;
  canUpdate: boolean;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IShift | null | undefined>(undefined);
  const list = shifts.data ?? [];

  // Archivar = active false (los turnos no se eliminan)
  const toggleActive = async (shift: IShift) => {
    const ok = await modalConfirm(
      shift.active ? `"${shift.name}" ya no se podrá asignar.` : `"${shift.name}" se podrá asignar de nuevo.`,
      { title: shift.active ? "¿Archivar el turno?" : "¿Reactivar el turno?", confirmText: shift.active ? "Archivar" : "Reactivar" },
    );
    if (!ok) return;
    const res = await withLoading(updateShift(shift.id, { active: !shift.active }), "Guardando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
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
                return (
                  <tr key={shift.id} className="hover:bg-base-200">
                    <td className="font-medium">
                      {shift.name}
                      {night && <span className="badge badge-secondary badge-soft badge-xs ml-2">Nocturno</span>}
                      {shift.tolerances && <span className="badge badge-ghost badge-xs ml-2">Tolerancias propias</span>}
                    </td>
                    <td className="text-base-content/70 whitespace-nowrap">
                      {shift.days.filter((day) => day.works).map((day) => WEEK_DAY_NAMES[day.day].slice(0, 2)).join(" · ")}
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
                        <button type="button" aria-label={`Editar ${shift.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog(shift)}>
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

      {dialog !== undefined && <ShiftDialog shift={dialog} defaultTolerances={defaultTolerances} onClose={() => setDialog(undefined)} />}
    </section>
  );
}
