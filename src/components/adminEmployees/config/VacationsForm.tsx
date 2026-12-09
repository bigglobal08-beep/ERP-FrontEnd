"use client";

import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useFieldArray, useWatch } from "react-hook-form";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FormGroup from "@/components/ui/form/FormGroup";
import InfoTip from "@/components/ui/form/InfoTip";
import useZodForm from "@/hooks/useZodForm";
import { vacationDaysFor, type IEmployeeSettingsSections, type IVacationTableRow } from "@/lib/adminEmployees/interface";
import { toVacationsInput, vacationsSchema, type SettingsSectionValues } from "@/schemas/employee-settings.schema";
import { SectionForm, useSaveSection } from "./SettingsSection";

type Values = SettingsSectionValues<"vacations">;

/** Primer año de antigüedad (de 1 a 60, lo que revisa el back) en que la tabla queda por debajo de la ley. */
function firstBelowLaw(table: IVacationTableRow[], lft: IVacationTableRow[]) {
  const rows = table.filter((row) => Number.isInteger(row.fromYear) && Number.isInteger(row.days));
  if (!rows.length) return null;
  for (let years = 1; years <= 60; years += 1) {
    const own = vacationDaysFor(rows, years);
    const law = vacationDaysFor(lft, years);
    if (own < law) return { years, own, law };
  }
  return null;
}

export default function VacationsForm({
  values,
  editable,
  lftTable,
}: {
  values: IEmployeeSettingsSections["vacations"];
  editable: boolean;
  // Mínimo de ley (lftVacationTable)
  lftTable: IVacationTableRow[];
}) {
  const methods = useZodForm(vacationsSchema, { defaultValues: values });
  const save = useSaveSection("vacations", "la configuración de vacaciones", methods.setError);
  const { fields, append, remove, replace } = useFieldArray({ control: methods.control, name: "table" });
  const [table, advancesEnabled] = useWatch({ control: methods.control, name: ["table", "advances.enabled"] });
  const rows = (table ?? []) as IVacationTableRow[];
  const below = firstBelowLaw(rows, lftTable);
  const tableError = methods.formState.errors.table;
  const tableMessage = tableError?.message ?? tableError?.root?.message;

  const addRow = () => {
    const last = [...rows].sort((a, b) => (a.fromYear ?? 0) - (b.fromYear ?? 0)).pop();
    const fromYear = Math.min((last?.fromYear ?? 0) + 1, 60);
    append({ fromYear, days: Math.max(last?.days ?? 0, vacationDaysFor(lftTable, fromYear)) });
  };

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(form) => save({ vacations: toVacationsInput(form) })}>
      <section>
        <header className="border-base-300 mb-2 flex flex-wrap items-end justify-between gap-2 border-b pb-1">
          <div>
            <h3 className="inline-flex items-center gap-1 text-base font-semibold">
              Días por antigüedad
              <InfoTip text="Días de vacaciones según los años cumplidos. Cada renglón aplica desde ese año hasta el siguiente renglón; después del último se suman 2 días cada 5 años. Puede ser más generosa que la ley, nunca menos." />
            </h3>
          </div>
          {editable && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => replace(lftTable.map((row) => ({ ...row })))}
            >
              <RotateCcw className="size-4" />
              Restablecer a la ley
            </button>
          )}
        </header>

        <div className="overflow-x-auto">
          <table className="table table-sm max-w-xl">
            <thead>
              <tr>
                <th>Desde el año</th>
                <th>Días</th>
                <th>
                  <span className="inline-flex items-center gap-1">
                    Mínimo de ley
                    <InfoTip text="Lo que marca la Ley Federal del Trabajo (reforma 2023). La tabla de la empresa no puede quedar por debajo." />
                  </span>
                </th>
                {editable && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {fields.map((field, index) => {
                const row = rows[index];
                const law = row && Number.isInteger(row.fromYear) ? vacationDaysFor(lftTable, row.fromYear) : null;
                const isBelow = law !== null && row && Number.isInteger(row.days) && row.days < law;
                return (
                  <tr key={field.id}>
                    <td className="min-w-28">
                      <FieldNumber<Values> name={`table.${index}.fromYear`} widget="integer" aria-label={`Desde el año, renglón ${index + 1}`} />
                    </td>
                    <td className="min-w-28">
                      <FieldNumber<Values>
                        name={`table.${index}.days`}
                        widget="integer"
                        aria-label={`Días, renglón ${index + 1}`}
                        className={isBelow ? "input-error" : ""}
                      />
                    </td>
                    <td className={`whitespace-nowrap ${isBelow ? "text-error font-medium" : "text-base-content/60"}`}>
                      {law === null ? "—" : `${law} días`}
                      {isBelow && " · por debajo de la ley"}
                    </td>
                    {editable && (
                      <td>
                        <button
                          type="button"
                          aria-label={`Quitar renglón ${index + 1}`}
                          className="btn btn-ghost btn-xs btn-square"
                          disabled={fields.length <= 1}
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {tableMessage && <p className="text-error mt-1 text-sm">{tableMessage}</p>}
        {/* El back revisa de 1 a 60 años: un hueco entre renglones también puede quedar por debajo */}
        {below && (
          <p className="text-error mt-1 text-sm">
            Con {below.years} {below.years === 1 ? "año" : "años"} de antigüedad la ley da {below.law} días y la tabla da {below.own}: no puede ser menor.
          </p>
        )}
        {editable && (
          <button type="button" className="btn btn-ghost btn-sm mt-2" disabled={fields.length >= 60} onClick={addRow}>
            <Plus className="size-4" />
            Agregar renglón
          </button>
        )}
      </section>

      <FormGroup md={2}>
        <FieldNumber<Values>
          name="pendingCutoffDays"
          label="Días de corte de vacaciones pendientes *"
          widget="integer"
          info="Si el líder no ha firmado unas vacaciones, esos días no llevan falta mientras tanto. Este número de días antes de que termine el periodo de nómina, los días ya pasados que sigan sin firma reciben su falta. Ejemplo con 3: el periodo cierra el 15, el día 12 se ponen las faltas."
        />
        <FieldBoolean<Values>
          name="requireEnjoymentConfirmation"
          label="Pedir confirmación de disfrute"
          variant="toggle"
          info="Al regresar, el empleado firma que sí disfrutó sus vacaciones. Se puede firmar desde su fecha de regreso."
        />
      </FormGroup>

      <FormGroup md={2}>
        <FieldBoolean<Values>
          name="advances.enabled"
          label="Vacaciones adelantadas"
          variant="toggle"
          info="Permite pedir vacaciones antes de cumplir el año o con más días de los que tiene. Los días adelantados se descuentan de su siguiente periodo vacacional. Ejemplo: le corresponden 12 y adelantó 3, en su aniversario recibe 9. Apagado: el sistema no permite adelantos."
        />
        <ConditionalRender cond={!!advancesEnabled}>
          <FieldNumber<Values>
            name="advances.maxDays"
            label="Máximo de días adelantados *"
            widget="integer"
            info="Cuántos días puede adelantar un empleado como máximo. Nunca más de los que le tocarán en su siguiente aniversario."
          />
        </ConditionalRender>
      </FormGroup>
    </SectionForm>
  );
}
