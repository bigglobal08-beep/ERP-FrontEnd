"use client";

import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useFormState, useWatch } from "react-hook-form";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldChoice from "@/components/ui/form/FieldChoice";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FormGroup from "@/components/ui/form/FormGroup";
import { useFormEditing } from "@/components/ui/form/formEditing";
import useZodForm from "@/hooks/useZodForm";
import { ATTENDANCE_BONUS_RULE_OPTIONS, PER_PERIOD_LABELS, VOUCHER_DISCOUNT_OPTIONS } from "@/lib/adminEmployees/benefits";
import {
  WEEK_DAY_OPTIONS,
  type IEmployeeRef,
  type IEmployeeSettingsSections,
  type PayFrequency,
} from "@/lib/adminEmployees/interface";
import {
  annualPremiumSchema,
  attendanceBonusSchema,
  vouchersSchema,
  type SettingsSectionValues,
} from "@/schemas/employee-settings.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import { SectionForm, useSaveSection } from "./SettingsSection";

type FormProps<K extends keyof IEmployeeSettingsSections> = {
  values: IEmployeeSettingsSections[K];
  editable: boolean;
};

// ---- Vales ----

type VoucherValues = SettingsSectionValues<"vouchers">;

/** Montos especiales: empleado (activos) y monto, con agregar y quitar. Un 400 de vouchers.employeeAmounts sale arriba. */
function EmployeeAmountsField({ known }: { known: Many2oneOption[] }) {
  const { editing } = useFormEditing();
  const { fields, append, remove } = useFieldArray<VoucherValues, "employeeAmounts">({ name: "employeeAmounts" });
  const { errors } = useFormState<VoucherValues>({ name: "employeeAmounts" });
  const message = errors.employeeAmounts?.message ?? errors.employeeAmounts?.root?.message;

  return (
    <FieldWrapper
      name="employeeAmounts"
      label="Montos especiales"
      info="Es el monto de un periodo normal. Si el periodo tiene más o menos días, se ajusta en proporción. Con 0 no recibe vales. Si el monto general es 0, el especial se paga fijo."
    >
      <div className="flex flex-col gap-2">
        {message && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {message}
          </div>
        )}
        {!fields.length ? (
          <p className="text-base-content/60 text-sm">Todos reciben el valor por día.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Empleado</th>
                  <th className="w-48">Monto</th>
                  {editing && <th className="w-10" />}
                </tr>
              </thead>
              <tbody>
                {fields.map((field, index) => (
                  <tr key={field.id} className="align-top">
                    <td className="min-w-64">
                      <FieldMany2one<VoucherValues>
                        name={`employeeAmounts.${index}.employeeId`}
                        options={known}
                        loadOptions={searchEmployeeOptions}
                        placeholder="Buscar empleado..."
                      />
                    </td>
                    <td>
                      <FieldNumber<VoucherValues> name={`employeeAmounts.${index}.amount`} widget="monetary" />
                    </td>
                    {editing && (
                      <td className="pt-4">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-square text-error"
                          aria-label={`Quitar monto especial ${index + 1}`}
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {editing && fields.length < 1000 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm self-start"
            // Sin empleado ni monto: el formulario pide los dos antes de guardar
            onClick={() => append({ employeeId: "", amount: undefined as unknown as number })}
          >
            <Plus className="size-4" aria-hidden="true" />
            Agregar monto especial
          </button>
        )}
      </div>
    </FieldWrapper>
  );
}

/**
 * Vales de despensa (sección vouchers): con el switch apagado los demás campos se ven deshabilitados, pero se
 * guardan igual (la sección va completa).
 */
export function VouchersForm({
  values,
  editable,
  payrollFrequency,
  known,
}: FormProps<"vouchers"> & { payrollFrequency: PayFrequency | null; known: IEmployeeRef[] }) {
  const methods = useZodForm(vouchersSchema, { defaultValues: values });
  const save = useSaveSection("vouchers", "la configuración de vales", methods.setError);
  const enabled = useWatch({ control: methods.control, name: "enabled" });
  const dayValue = useWatch({ control: methods.control, name: "dayDiscount" });
  const frequency = payrollFrequency
    ? `${PER_PERIOD_LABELS[payrollFrequency]} (Configuración → Periodos de nómina)`
    : "Por periodo de nómina";

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(vouchers) => save({ vouchers })}>
      <FieldBoolean<VoucherValues> name="enabled" label="Pagar vales de despensa" variant="toggle" />
      {/* fieldset y no disabled en cada campo: un campo deshabilitado de react-hook-form no se guarda */}
      <fieldset disabled={!enabled} className={`flex flex-col gap-6 ${enabled ? "" : "opacity-60"}`}>
        <FormGroup md={3}>
          <FieldNumber<VoucherValues>
            name="amount"
            label="Monto de un periodo normal *"
            widget="monetary"
            info="Referencia para los montos especiales. Lo que se paga es el valor por día × los días laborables."
            hint={frequency}
          />
          <FieldNumber<VoucherValues>
            name="dayDiscount"
            label="Valor por día *"
            info="Se paga por cada día laborable del periodo y es lo que se descuenta por día. Los días laborables salen de Configuración → Faltas."
            decimals={3}
            hint="En pesos, hasta 3 decimales"
          />
          <FieldNumber<VoucherValues>
            name="hourDiscount"
            label="Descuento por hora *"
            decimals={3}
            hint="En pesos, hasta 3 decimales"
          />
        </FormGroup>
        {dayValue === 0 && (
          <div role="status" className="alert alert-warning alert-soft py-2 text-sm">
            Sin valor por día se paga el monto fijo por periodo.
          </div>
        )}
        <FieldWrapper name="discounts" label="Qué descuenta">
          <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {VOUCHER_DISCOUNT_OPTIONS.map((option) => (
              <FieldBoolean<VoucherValues>
                key={option.key}
                name={`discounts.${option.key}`}
                label={option.label}
                direction="row"
              />
            ))}
          </div>
        </FieldWrapper>
        <EmployeeAmountsField known={known.map(toEmployeeOption)} />
      </fieldset>
    </SectionForm>
  );
}

// ---- Bono de asistencia ----

type BonusValues = SettingsSectionValues<"attendanceBonus">;

const FREQUENCY_OPTIONS = [
  { value: "monthly", label: "Mensual" },
  { value: "period", label: "Por periodo de nómina" },
];

export function AttendanceBonusForm({ values, editable }: FormProps<"attendanceBonus">) {
  const methods = useZodForm(attendanceBonusSchema, { defaultValues: values });
  const save = useSaveSection("attendanceBonus", "el bono de asistencia", methods.setError);
  const enabled = useWatch({ control: methods.control, name: "enabled" });

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(attendanceBonus) => save({ attendanceBonus })}>
      <FieldBoolean<BonusValues> name="enabled" label="Pagar bono de asistencia y puntualidad perfecta" variant="toggle" />
      <fieldset disabled={!enabled} className={`flex flex-col gap-6 ${enabled ? "" : "opacity-60"}`}>
        <FormGroup md={2}>
          <FieldNumber<BonusValues> name="amount" label="Monto *" widget="monetary" />
          <FieldRadio<BonusValues>
            name="frequency"
            label="Periodicidad *"
            options={FREQUENCY_OPTIONS}
            info="Mensual: se paga en el periodo donde termina el mes"
          />
        </FormGroup>
        <FieldChoice<BonusValues>
          name="requiredDays"
          label="Días en que debe checar *"
          options={WEEK_DAY_OPTIONS}
          orientation="horizontal"
          info="Los días en que nadie de la empresa checó (festivos o cierres) no se exigen."
        />
        <FieldWrapper
          name="lostBy"
          label="Lo quita"
          info="Lo que no lo quita tampoco se exige ese día (por ejemplo, si las vacaciones no lo quitan, ese día no necesita checar)."
        >
          <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {ATTENDANCE_BONUS_RULE_OPTIONS.map((option) => (
              <FieldBoolean<BonusValues> key={option.key} name={`lostBy.${option.key}`} label={option.label} direction="row" />
            ))}
          </div>
        </FieldWrapper>
      </fieldset>
    </SectionForm>
  );
}

// ---- Prima anual ----

export function AnnualPremiumForm({ values, editable }: FormProps<"annualPremium">) {
  const methods = useZodForm(annualPremiumSchema, { defaultValues: values });
  const save = useSaveSection("annualPremium", "la prima anual", methods.setError);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(annualPremium) => save({ annualPremium })}>
      <FormGroup md={2}>
        <FieldNumber<SettingsSectionValues<"annualPremium">>
          name="percent"
          label="Porcentaje de la prima *"
          decimals={2}
          info="Se aplica al salario de los días de vacaciones que le tocan por los años que cumple. La Ley Federal del Trabajo pide al menos 25%."
          hint="El cambio aplica a las prenóminas abiertas; las cerradas no cambian."
        />
      </FormGroup>
    </SectionForm>
  );
}
