"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { setHolidayWorkers } from "@/app/actions/employee-settings-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FormLayout from "@/components/ui/form/FormLayout";
import TopError from "@/components/ui/form/TopError";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import { formatShortDate, type IHoliday } from "@/lib/adminEmployees/interface";
import {
  HOLIDAY_WORKERS_MAX,
  holidayWorkersSchema,
  toHolidayWorkersInput,
  toHolidayWorkersValues,
  type HolidayWorkersInput,
  type HolidayWorkersType,
} from "@/schemas/employee-settings.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";

type Values = HolidayWorkersInput;

/** Ayuda del diálogo según el tipo de festivo. */
function helpText(holiday: IHoliday) {
  if (holiday.source === "lft") return "Se les paga conforme a la ley: salen en prenómina con la clave de Festivo laborado.";
  if (holiday.chargeToVacation) {
    return "Cada persona elige otro día para descansar. Ese día es el que se descuenta de sus vacaciones. Mientras no elija, no se le descuenta nada.";
  }
  return "Cada persona elige otro día para descansar, sin descuento.";
}

/** Quién trabaja un festivo y, en los de la empresa, el día que descansa en su lugar. Guarda la lista completa. */
export default function HolidayWorkersDialog({ holiday, onClose }: { holiday: IHoliday; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(holidayWorkersSchema, { defaultValues: toHolidayWorkersValues(holiday) });
  const { fields, append, remove } = useFieldArray<Values, "workers">({ control: methods.control, name: "workers" });
  const rows = useWatch({ control: methods.control, name: "workers" }) ?? [];
  const [serverError, setServerError] = useState<string | null>(null);
  // Los de ley no llevan día de reemplazo
  const withReplacement = holiday.source !== "lft";
  // Nombres de quienes ya estaban guardados, para mostrarlos en sus selectores
  const known = (holiday.workers ?? []).map((worker) => toEmployeeOption(worker.employee));

  // Cada selector no ofrece a las personas ya elegidas en los otros renglones
  const searchFor = (index: number) => async (search: string) => {
    const taken = new Set(rows.flatMap((row, i) => (i !== index && row?.employeeId ? [row.employeeId] : [])));
    return (await searchEmployeeOptions(search)).filter((option) => !taken.has(option.value));
  };

  const onSubmit = async (values: HolidayWorkersType) => {
    if (!(await modalConfirm(`¿Seguro que quieres guardar quién trabaja "${holiday.name}"?`))) return false;
    setServerError(null);
    const res = await withLoading(setHolidayWorkers(holiday.id, toHolidayWorkersInput(values, holiday)), "Guardando...");
    if (!res.success) {
      if (res.status === 400) {
        // workers.{i}.campo va en su renglón; "workers" (prenómina cerrada) o sin campo, arriba de la lista
        const fieldErrors = res.fieldErrors ?? [];
        const rowErrors = fieldErrors.filter(({ field }) => /^workers\.\d+\.(employeeId|replacementDate)$/.test(field));
        for (const { field, message } of rowErrors) {
          methods.setError(field as `workers.${number}.employeeId`, { type: "server", message });
        }
        const general = fieldErrors.find(({ field }) => !rowErrors.some((item) => item.field === field));
        if (general || !rowErrors.length) setServerError(general?.message ?? res.message);
      } else {
        await modalError(res.message);
        if (res.status === 403 || res.status === 404) router.refresh();
      }
      return false;
    }
    onClose();
    await modalSuccess(res.message || "Se guardó quién trabaja el festivo");
    router.refresh();
  };

  return (
    <FormDialog title={`Quién trabaja el ${holiday.name} (${formatShortDate(holiday.date)})`} onClose={onClose} wide>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="text-base-content/70 mb-3 text-sm">{helpText(holiday)}</p>
        <TopError message={serverError} />
        {!fields.length ? (
          <p className="text-base-content/60 mb-2 text-sm">Nadie lo trabaja: todos descansan el festivo.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Empleado</th>
                  {withReplacement && <th className="w-52">Día que descansa</th>}
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {fields.map((field, index) => (
                  <tr key={field.id} className="align-top">
                    <td className="min-w-60">
                      <FieldMany2one<Values>
                        name={`workers.${index}.employeeId`}
                        options={known}
                        loadOptions={searchFor(index)}
                        placeholder="Buscar por nombre o número"
                      />
                    </td>
                    {withReplacement && (
                      <td>
                        <FieldDate<Values> name={`workers.${index}.replacementDate`} placeholder="Sin elegir" />
                      </td>
                    )}
                    <td className="pt-4">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-square text-error"
                        aria-label={`Quitar persona ${index + 1}`}
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-2 flex flex-wrap justify-between gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => append({ employeeId: "", replacementDate: null })}
            disabled={fields.length >= HOLIDAY_WORKERS_MAX}
          >
            <Plus className="size-4" aria-hidden="true" />
            Agregar persona
          </button>
          <button type="submit" className="btn btn-neutral btn-sm">
            Guardar
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}
