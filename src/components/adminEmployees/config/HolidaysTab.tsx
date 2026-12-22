"use client";

import { CalendarDays, Pencil, Plus, Scale, Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { createHoliday, deleteHoliday, loadLftHolidays, updateHoliday } from "@/app/actions/employee-settings-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import InfoTip from "@/components/ui/form/InfoTip";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { businessWeekday, formatBusinessDate, type IHoliday } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import {
  holidaySchema,
  toHolidayInput,
  toHolidayValues,
  type HolidaySchemaInput,
  type HolidaySchemaType,
} from "@/schemas/employee-settings.schema";
import HolidayWorkersDialog from "./HolidayWorkersDialog";
import YearSelect from "./YearSelect";

type Values = HolidaySchemaInput;

function HolidayDialog({ holiday, onClose }: { holiday: IHoliday | null; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(holidaySchema, { defaultValues: toHolidayValues(holiday) });
  const showError = useActionError(methods.setError);
  const isLft = holiday?.source === "lft";
  // Con personas que lo trabajan, el back no deja cambiar la fecha (el error sale en el campo)
  const hasWorkers = !!holiday?.workers?.length;

  const onSubmit = async (values: HolidaySchemaType) => {
    const confirmed = await modalConfirm(holiday ? "¿Seguro que quieres guardar el festivo?" : "¿Seguro que quieres crear este festivo?");
    if (!confirmed) return false;
    const input = toHolidayInput(values, holiday);
    const res = await withLoading(holiday ? updateHoliday(holiday.id, input) : createHoliday(input), "Guardando festivo...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={holiday ? "Editar festivo" : "Nuevo festivo"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldDate<Values>
          name="date"
          label="Fecha *"
          info="Día de descanso obligatorio. Ese día no genera falta y no cuenta como día de vacaciones."
          hint={hasWorkers ? "Quita primero a quienes lo trabajan para cambiar la fecha" : undefined}
        />
        <FieldText<Values> name="name" label="Nombre *" maxLength={80} info="Cómo se muestra en el calendario y en los reportes." />
        <ConditionalRender cond={!!holiday}>
          <FieldBoolean<Values> name="active" label="Festivo activo" variant="toggle" info="Inactivo: ese día se trabaja normal (por ejemplo, si la empresa lo recorre a otra fecha)." />
        </ConditionalRender>
        {/* Formulario compartido: en los de ley (descanso obligatorio) el switch se ve apagado y deshabilitado, y no se manda */}
        <FieldBoolean<Values>
          name="chargeToVacation"
          label="Descontar de las vacaciones"
          variant="toggle"
          disabled={isLft}
          hint={
            isLft
              ? "Los festivos de ley no se descuentan de las vacaciones"
              : "Nadie trabaja este día, pero se resta del saldo de vacaciones de cada empleado (ej. 24 de diciembre)."
          }
        />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

// De ley, Otorgado (no se descuenta) o A cuenta de vacaciones (se resta del saldo de cada empleado)
function HolidayTypeBadge({ holiday }: { holiday: IHoliday }) {
  if (holiday.source === "lft") return <span className="badge badge-sm badge-info badge-soft">De ley</span>;
  if (holiday.chargeToVacation) {
    return <span className="badge badge-sm badge-warning badge-soft whitespace-nowrap">A cuenta de vacaciones</span>;
  }
  return <span className="badge badge-sm badge-ghost">Otorgado</span>;
}

/** "2 personas" con los nombres en el tooltip; punto ámbar si a alguien le falta elegir su día de descanso. */
function HolidayWorkersCell({ holiday }: { holiday: IHoliday }) {
  const workers = holiday.workers ?? [];
  if (!workers.length) return <span className="text-base-content/50">—</span>;
  // Solo los de la empresa llevan día de reemplazo
  const pending = holiday.source === "lft" ? 0 : workers.filter((worker) => !worker.replacementDate).length;
  const names = workers.map((worker) => worker.employee.name).join(", ");
  const tip = pending ? `${names} · ${pending} sin día elegido` : names;
  return (
    <span className="tooltip" data-tip={tip}>
      <span className="badge badge-sm badge-ghost gap-1 whitespace-nowrap" aria-label={tip}>
        {pending > 0 && <span className="status status-warning" aria-hidden="true" />}
        {workers.length} {workers.length === 1 ? "persona" : "personas"}
      </span>
    </span>
  );
}

export default function HolidaysTab({
  holidays,
  year,
  currentYear,
  canCreate,
  canUpdate,
  canDelete,
}: {
  holidays: ActionResponse<IHoliday[]>;
  year: number;
  currentYear: number;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IHoliday | null | undefined>(undefined);
  const [workersOf, setWorkersOf] = useState<IHoliday | null>(null);
  const list = holidays.data ?? [];

  const loadLft = async () => {
    if (!(await modalConfirm(`Se agregarán los festivos de ley de ${year} que falten. Los que ya tienes no se tocan.`, { title: `¿Cargar festivos de ley ${year}?`, confirmText: "Cargar" }))) return;
    const res = await withLoading(loadLftHolidays(year), "Cargando festivos...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const remove = async (holiday: IHoliday) => {
    const ok = await modalConfirm(`Se eliminará "${holiday.name}" (${formatBusinessDate(holiday.date)}). No se puede deshacer.`, {
      title: "¿Eliminar el festivo?",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(deleteHoliday(holiday.id), "Eliminando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  return (
    <section>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <YearSelect year={year} currentYear={currentYear} />
        {canCreate && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline btn-sm" onClick={loadLft}>
              <Scale className="size-4" />
              Cargar festivos de ley {year}
            </button>
            <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog(null)}>
              <Plus className="size-4" />
              Nuevo festivo
            </button>
          </div>
        )}
      </header>
      <p className="text-base-content/60 mb-3 text-sm">Las jornadas electorales se agregan a mano.</p>

      {!holidays.success ? (
        <StateMessage variant="error" message={holidays.message} />
      ) : !list.length ? (
        <StateMessage message={`${year} no tiene festivos.`} />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Nombre</th>
                <th>
                  <span className="inline-flex items-center gap-1">
                    Origen
                    <InfoTip text="Ley: lo cargó el sistema con los festivos de la Ley Federal del Trabajo. Empresa: lo agregó la empresa." />
                  </span>
                </th>
                <th>
                  <span className="inline-flex items-center gap-1">
                    Tipo
                    <InfoTip text="Otorgado: no se descuenta. A cuenta de vacaciones: nadie trabaja, pero se resta del saldo de vacaciones de cada empleado. Los de ley nunca se descuentan." />
                  </span>
                </th>
                <th>Lo trabajan</th>
                <th>Estatus</th>
                {(canUpdate || canDelete) && <th className="w-28" />}
              </tr>
            </thead>
            <tbody>
              {list.map((holiday) => (
                <tr key={holiday.id} className="hover:bg-base-200">
                  <td className="whitespace-nowrap">
                    <span className="flex items-center gap-2">
                      <CalendarDays className="text-base-content/50 size-4 shrink-0" aria-hidden="true" />
                      <span>
                        {formatBusinessDate(holiday.date)}
                        <span className="text-base-content/60 block text-xs capitalize">{businessWeekday(holiday.date)}</span>
                      </span>
                    </span>
                  </td>
                  <td className="font-medium">{holiday.name}</td>
                  <td>
                    <span className={`badge badge-sm ${holiday.source === "lft" ? "badge-info badge-soft" : "badge-ghost"}`}>
                      {holiday.source === "lft" ? "Ley" : "Empresa"}
                    </span>
                  </td>
                  <td>
                    <HolidayTypeBadge holiday={holiday} />
                  </td>
                  <td>
                    <HolidayWorkersCell holiday={holiday} />
                  </td>
                  <td><StatusBadge active={holiday.active} /></td>
                  {(canUpdate || canDelete) && (
                    <td>
                      <div className="flex justify-end gap-1">
                        {canUpdate && (
                          <span className="tooltip" data-tip="Quién lo trabaja">
                            <button
                              type="button"
                              aria-label={`Quién trabaja ${holiday.name}`}
                              className="btn btn-ghost btn-xs btn-square"
                              onClick={() => setWorkersOf(holiday)}
                            >
                              <Users className="size-4" />
                            </button>
                          </span>
                        )}
                        {canUpdate && (
                          <button type="button" aria-label={`Editar ${holiday.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog(holiday)}>
                            <Pencil className="size-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" aria-label={`Eliminar ${holiday.name}`} className="btn btn-ghost btn-xs btn-square text-error" onClick={() => remove(holiday)}>
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog !== undefined && <HolidayDialog holiday={dialog} onClose={() => setDialog(undefined)} />}
      {workersOf && <HolidayWorkersDialog holiday={workersOf} onClose={() => setWorkersOf(null)} />}
    </section>
  );
}
