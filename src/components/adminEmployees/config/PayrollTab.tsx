"use client";

import { CalendarPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";
import { generatePayPeriods } from "@/app/actions/employee-settings-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FormGroup from "@/components/ui/form/FormGroup";
import InfoTip from "@/components/ui/form/InfoTip";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import {
  GRID_FREQUENCIES,
  PAY_FREQUENCIES,
  formatBusinessDate,
  type IEmployeeSettingsSections,
  type IPayPeriod,
} from "@/lib/adminEmployees/interface";
import { payrollSchema, type SettingsSectionValues } from "@/schemas/employee-settings.schema";
import { RESCHEDULE_WARNING, SectionForm, useSaveSection } from "./SettingsSection";
import YearSelect from "./YearSelect";

type Values = SettingsSectionValues<"payroll">;

const YEAR_RULES = [
  {
    value: "calendarYear",
    label: "Reiniciar cada año (el primero empieza el 1 de enero y el último cierra el 31 de diciembre)",
  },
  { value: "continuous", label: "Continuos (sin cortar por año)" },
];

function PayrollForm({ values, editable }: { values: IEmployeeSettingsSections["payroll"]; editable: boolean }) {
  const methods = useZodForm(payrollSchema, { defaultValues: values });
  const save = useSaveSection("payroll", "los periodos de nómina", methods.setError);
  const [frequency, yearRule] = useWatch({ control: methods.control, name: ["frequency", "yearRule"] });
  const grid = GRID_FREQUENCIES.includes(frequency);

  const onSubmit = (form: IEmployeeSettingsSections["payroll"]) => {
    // La regla y el ancla solo aplican a semanal y catorcenal: en las demás se conservan las guardadas
    const formGrid = GRID_FREQUENCIES.includes(form.frequency);
    const payroll = {
      frequency: form.frequency,
      yearRule: formGrid ? form.yearRule : values.yearRule,
      anchorDate: formGrid && form.yearRule === "continuous" ? form.anchorDate || null : values.anchorDate,
    };
    const changed =
      payroll.frequency !== values.frequency || payroll.yearRule !== values.yearRule || payroll.anchorDate !== values.anchorDate;
    return save({ payroll }, changed ? { warning: RESCHEDULE_WARNING } : {});
  };

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={onSubmit}>
      <FormGroup md={2}>
        <FieldSelect<Values>
          name="frequency"
          label="Frecuencia de pago *"
          options={PAY_FREQUENCIES}
          info="Cada cuánto paga la empresa. Semanal: 7 días. Catorcenal: 14 días. Quincenal: del 1 al 15 y del 16 al fin de mes. Mensual: el mes completo. Si la cambias, el periodo actual se queda igual y desde el siguiente se usa la nueva."
        />
      </FormGroup>
      <ConditionalRender cond={grid}>
        <FormGroup md={2}>
          <FieldRadio<Values>
            name="yearRule"
            label="Cómo se cortan por año"
            options={YEAR_RULES}
            info="Reiniciar cada año: el primer periodo empieza el 1 de enero y el último cierra el 31 de diciembre (si queda incompleto, se une al anterior). Continuos: bloques siempre iguales sin cortar por año; un periodo puede empezar en diciembre y terminar en enero."
          />
          <ConditionalRender cond={yearRule === "continuous"}>
            <FieldDate<Values>
              name="anchorDate"
              label="Inicio del primer periodo"
              info="Solo para periodos continuos: fecha en que empieza un periodo, y de ahí se cuentan bloques de 7 o 14 días. Vacío = el inicio de semana igual o anterior al 1 de enero."
            />
          </ConditionalRender>
        </FormGroup>
      </ConditionalRender>
    </SectionForm>
  );
}

function PeriodsTable({
  periods,
  year,
  currentYear,
  canCreate,
}: {
  periods: ActionResponse<IPayPeriod[]>;
  year: number;
  currentYear: number;
  canCreate: boolean;
}) {
  const router = useRouter();
  const list = periods.data ?? [];

  const generate = async () => {
    if (!(await modalConfirm(`Se generarán los periodos de nómina de ${year} con la regla actual.`, { title: `¿Generar periodos ${year}?`, confirmText: "Generar" }))) return;
    const res = await withLoading(generatePayPeriods(year), "Generando periodos...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <section className="mt-8">
      <header className="border-base-300 mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <h3 className="text-base font-semibold">Periodos de {year}</h3>
        <YearSelect year={year} currentYear={currentYear} />
      </header>

      {!periods.success ? (
        <StateMessage variant="error" message={periods.message} />
      ) : !list.length ? (
        <StateMessage message={`${year} no tiene periodos.`}>
          {canCreate && (
            <button type="button" className="btn btn-neutral btn-sm" onClick={generate}>
              <CalendarPlus className="size-4" />
              Generar periodos {year}
            </button>
          )}
        </StateMessage>
      ) : (
        <div className="max-h-[32rem] overflow-auto">
          <table className="table table-sm table-pin-rows">
            <thead>
              <tr>
                <th>No.</th>
                <th>Del</th>
                <th>Al</th>
                <th className="text-right">Días</th>
                <th>
                  <span className="inline-flex items-center gap-1">
                    Estado
                    <InfoTip
                      text="Abierto: la prenómina todavía se puede modificar. Cerrado: la prenómina ya salió y el periodo queda congelado; lo que se capture después entra al siguiente como extemporáneo."
                      position="left"
                    />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((period) => (
                <tr key={period.id} className={period.isCurrent ? "bg-primary/10 font-medium" : "hover:bg-base-200"}>
                  <td>
                    {period.number}
                    {period.isCurrent && <span className="badge badge-primary badge-xs ml-2">Actual</span>}
                  </td>
                  <td className="whitespace-nowrap">{formatBusinessDate(period.startDate)}</td>
                  <td className="whitespace-nowrap">{formatBusinessDate(period.endDate)}</td>
                  <td className="text-right">{period.days}</td>
                  <td>
                    <span className={`badge badge-soft badge-sm ${period.status === "open" ? "badge-success" : "badge-neutral"}`}>
                      {period.status === "open" ? "Abierto" : "Cerrado"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function PayrollTab({
  values,
  editable,
  periods,
  year,
  currentYear,
  canCreate,
}: {
  values: IEmployeeSettingsSections["payroll"];
  editable: boolean;
  periods: ActionResponse<IPayPeriod[]>;
  year: number;
  currentYear: number;
  canCreate: boolean;
}) {
  return (
    <>
      {/* Se vuelve a montar con los datos que regresa el back */}
      <PayrollForm key={JSON.stringify(values)} values={values} editable={editable} />
      <PeriodsTable periods={periods} year={year} currentYear={currentYear} canCreate={canCreate} />
    </>
  );
}
