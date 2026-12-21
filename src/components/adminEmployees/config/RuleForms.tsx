"use client";

import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldChoice from "@/components/ui/form/FieldChoice";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FormGroup from "@/components/ui/form/FormGroup";
import useZodForm from "@/hooks/useZodForm";
import { Plus, Trash2 } from "lucide-react";
import { useController, useWatch } from "react-hook-form";
import {
  GRID_FREQUENCIES,
  PENALTY_PERIOD_OPTIONS,
  PREPAYROLL_CODES,
  TIMEZONES,
  WEEK_DAY_OPTIONS,
  WEEK_DAY_SHORT,
  WEEK_DAYS,
  type IEmployeeSettingsSections,
  type PayFrequency,
} from "@/lib/adminEmployees/interface";
import {
  absencesSchema,
  actsSchema,
  attendanceSchema,
  certificatesSchema,
  generalSchema,
  overtimeSchema,
  penaltiesSchema,
  prepayrollSchema,
  type SettingsSectionValues,
} from "@/schemas/employee-settings.schema";
import { RESCHEDULE_WARNING, SectionForm, useSaveSection } from "./SettingsSection";

type FormProps<K extends keyof IEmployeeSettingsSections> = {
  values: IEmployeeSettingsSections[K];
  editable: boolean;
};

// ---- General ----

export function GeneralForm({ values, editable, payrollFrequency }: FormProps<"general"> & { payrollFrequency: PayFrequency | null }) {
  type Values = SettingsSectionValues<"general">;
  const methods = useZodForm(generalSchema, { defaultValues: values });
  const save = useSaveSection("general", "la configuración general", methods.setError);
  // Si la zona guardada no es de la lista, se agrega para que se vea tal cual
  const zones = TIMEZONES.some((zone) => zone.value === values.timezone)
    ? TIMEZONES
    : [...TIMEZONES, { value: values.timezone, label: values.timezone }];

  return (
    <SectionForm
      methods={methods}
      editable={editable}
      onSubmit={(general) =>
        save(
          { general },
          // En semanal y catorcenal la cuadrícula de periodos sale del inicio de semana: el back los regenera
          general.weekStartsOn !== values.weekStartsOn && payrollFrequency && GRID_FREQUENCIES.includes(payrollFrequency)
            ? { warning: `Cambiar el inicio de semana mueve los periodos de nómina. ${RESCHEDULE_WARNING}` }
            : {},
        )
      }
    >
      <FormGroup md={2}>
        <FieldSelect<Values>
          name="timezone"
          label="Zona horaria *"
          options={zones}
          info="Todos los cálculos de días y horas (checadas, faltas, periodos) se hacen en esta zona. Elige la de la empresa, no la del servidor."
        />
        <FieldSelect<Values>
          name="weekStartsOn"
          label="Inicio de semana *"
          options={WEEK_DAY_OPTIONS}
          info="Día en que empieza la semana. Con periodos semanales o catorcenales que se reinician cada año, el primer periodo arranca en este día (el igual o anterior al 1 de enero)."
        />
      </FormGroup>
    </SectionForm>
  );
}

// ---- Checador ----

export function AttendanceForm({ values, editable }: FormProps<"attendance">) {
  type Values = SettingsSectionValues<"attendance">;
  const methods = useZodForm(attendanceSchema, { defaultValues: values });
  const save = useSaveSection("attendance", "la configuración del checador", methods.setError);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(attendance) => save({ attendance })}>
      <FormGroup md={2} lg={3}>
        <FieldNumber<Values>
          name="bonusEarlyMinutes"
          label="Anticipación para bono (min) *"
          widget="integer"
          info="Si el empleado checa su entrada al menos estos minutos antes de su hora, la entrada cuenta para el bono de puntualidad. Ejemplo con 5: entrada 9:00, checa 8:55 o antes."
        />
        <FieldNumber<Values>
          name="lateToleranceMinutes"
          label="Tolerancia de retardo (min) *"
          widget="integer"
          info="Minutos después de la hora de entrada que todavía son puntuales (sin bono). Pasando estos minutos, la entrada es retardo. Ejemplo con 10: entrada 9:00, checa 9:11 = retardo."
        />
        <FieldBoolean<Values>
          name="checkLunch"
          label="Se checa la comida"
          variant="toggle"
          info="Si está encendido, el empleado checa la salida y el regreso de comida, y se mide si se excedió del tiempo de comida de su turno."
        />
      </FormGroup>
      <FormGroup
        title="Ventanas de clasificación"
        info="El checador decide qué marca es cada checada (entrada, comida, salida, permiso) por su cercanía a la hora de cada una. Estas ventanas son los minutos antes y después de cada hora en que una checada cuenta como esa marca."
        md={2}
        lg={3}
      >
        <FieldNumber<Values> name="windows.entryMinutes" label="Entrada ± (min) *" widget="integer" info="Una checada hasta estos minutos antes o después de la hora de entrada cuenta como entrada." />
        <FieldNumber<Values> name="windows.exitBeforeMinutes" label="Salida antes (min) *" widget="integer" info="Una checada hasta estos minutos antes de la hora de salida cuenta como salida (salida antes de tiempo)." />
        <FieldNumber<Values> name="windows.exitAfterMinutes" label="Salida después (min) *" widget="integer" info="Una checada hasta estos minutos después de la hora de salida cuenta como salida normal." />
        <FieldNumber<Values> name="windows.lunchMinutes" label="Comida ± (min) *" widget="integer" info="Una checada hasta estos minutos antes o después de la hora de comida cuenta como salida o regreso de comida." />
        <FieldNumber<Values> name="windows.permissionMinutes" label="Permiso ± (min) *" widget="integer" info="Con un permiso por horas autorizado, una checada hasta estos minutos antes o después de la hora del permiso cuenta como salida o regreso del permiso." />
      </FormGroup>
    </SectionForm>
  );
}

// ---- Faltas ----

const WORKDAY_OPTIONS = WEEK_DAYS.map((day) => ({ value: day, label: WEEK_DAY_SHORT[day] }));

export function AbsencesForm({ values, editable }: FormProps<"absences">) {
  type Values = SettingsSectionValues<"absences">;
  const methods = useZodForm(absencesSchema, { defaultValues: values });
  const save = useSaveSection("absences", "la configuración de faltas", methods.setError);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(absences) => save({ absences })}>
      <FormGroup md={2}>
        <FieldText<Values>
          name="runAt"
          label="Hora del proceso diario *"
          type="time"
          info="Hora en que el sistema revisa el día anterior y pone falta a quien no checó (sin vacaciones, permiso autorizado ni incapacidad). Se procesa el día anterior para que cuenten los turnos que terminan de madrugada."
        />
        <FieldChoice<Values>
          name="workdays"
          label="Días que generan falta"
          options={WORKDAY_OPTIONS}
          variant="buttons"
          orientation="horizontal"
          info="Días en que no checar genera falta. Los festivos activos nunca generan falta."
        />
      </FormGroup>
    </SectionForm>
  );
}

// ---- Horas extras ----

export function OvertimeForm({ values, editable }: FormProps<"overtime">) {
  type Values = SettingsSectionValues<"overtime">;
  const methods = useZodForm(overtimeSchema, { defaultValues: values });
  const save = useSaveSection("overtime", "la configuración de horas extras", methods.setError);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(overtime) => save({ overtime })}>
      <FormGroup md={2}>
        <FieldBoolean<Values>
          name="requireManagementSignature"
          label="Firma de Dirección"
          variant="toggle"
          info="Las horas extras de los empleados llevan además la firma de Dirección. Dirección solo firma de enterado: no aprueba ni rechaza."
        />
        <FieldSelect<Values>
          name="weekStartsOn"
          label="Inicio de la semana para el total semanal *"
          options={WEEK_DAY_OPTIONS}
          info="La ley paga al doble las primeras 9 horas extras de la semana y al triple las demás. Este día marca dónde empieza esa semana."
        />
      </FormGroup>
    </SectionForm>
  );
}

// ---- Prenómina ----

export function PrepayrollForm({ values, editable }: FormProps<"prepayroll">) {
  type Values = SettingsSectionValues<"prepayroll">;
  const methods = useZodForm(prepayrollSchema, { defaultValues: values });
  const save = useSaveSection("prepayroll", "la configuración de prenómina", methods.setError);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(prepayroll) => save({ prepayroll })}>
      <FormGroup
        title="Claves de prenómina"
        info="Clave con la que cada incidencia sale en la prenómina, según tu sistema de nómina (por defecto, NOMIPAQ)."
        description="De 1 a 10 caracteres; se guardan en mayúsculas."
        sm={2}
        lg={4}
      >
        {PREPAYROLL_CODES.map(({ key, label, info }) => (
          <FieldText<Values> key={key} name={`codes.${key}`} label={`${label} *`} info={info} maxLength={10} className="uppercase" />
        ))}
      </FormGroup>
      <FormGroup md={3}>
        <FieldNumber<Values>
          name="hoursPerDay"
          label="Horas por jornada *"
          decimals={2}
          info="Horas que vale un día completo de trabajo. Se usa para convertir días en horas de descuento (una falta = una jornada)."
        />
        <FieldNumber<Values>
          name="halfHourUpToMinutes"
          label="Media hora hasta (min) *"
          widget="integer"
          info="Redondeo de los permisos por horas. Lo que sobra de las horas completas: de 1 a estos minutos cuenta media hora; más, una hora. Ejemplo con 40: 1 h 20 min = 1.5 horas; 1 h 50 min = 2 horas."
        />
        {/* Por ahora el back solo exporta NOMIPAQ */}
        <FieldSelect<Values>
          name="exportFormat"
          label="Formato de exportación"
          options={[{ value: "nomipaq", label: "NOMIPAQ" }]}
          info="Formato del archivo que se exporta para el sistema de nómina. Por ahora solo NOMIPAQ."
          disabled
        />
      </FormGroup>
    </SectionForm>
  );
}

// ---- Actas de inasistencia ----

export function ActsForm({ values, editable }: FormProps<"acts">) {
  type Values = SettingsSectionValues<"acts">;
  const methods = useZodForm(actsSchema, { defaultValues: values });
  const save = useSaveSection("acts", "la configuración de actas", methods.setError);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(acts) => save({ acts })}>
      <FormGroup md={2}>
        <FieldNumber<Values>
          name="witnesses"
          label="Número de testigos *"
          widget="integer"
          hint="De 0 a 10"
          info="Testigos que firman el acta de inasistencia, además del trabajador, su líder y RH."
        />
        <FieldNumber<Values>
          name="hearingHours"
          label="Plazo de audiencia (horas) *"
          widget="integer"
          hint="De 1 a 720 horas"
          info="Tiempo que tiene el trabajador para presentar su justificación después de que todos firman el acta."
        />
      </FormGroup>
    </SectionForm>
  );
}

// ---- Penalizaciones ----

export function PenaltiesForm({ values, editable }: FormProps<"penalties">) {
  type Values = SettingsSectionValues<"penalties">;
  const methods = useZodForm(penaltiesSchema, { defaultValues: values });
  const save = useSaveSection("penalties", "la configuración de penalizaciones", methods.setError);
  const [count, periodMonths, thenEach] = useWatch({ control: methods.control, name: ["lates.count", "lates.periodMonths", "lates.thenEach"] });
  const period = PENALTY_PERIOD_OPTIONS.find((option) => option.value === periodMonths)?.noun ?? "periodo";
  const plural = (value: unknown, word: string) => `${value} ${word}${value === 1 ? "" : "s"}`;
  // Ejemplo armado con los valores capturados
  const example = `Con ${plural(count || "N", "retardo")} en el ${period} se genera la primera penalización; después, ${
    thenEach === 1 ? "cada retardo más" : `cada ${plural(thenEach || "N", "retardo")} más`
  } en el mismo ${period} es otra.`;

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(penalties) => save({ penalties })}>
      <FormGroup md={2}>
        <FieldNumber<Values>
          name="days"
          label="Días de castigo por penalización *"
          widget="integer"
          hint="De 1 a 30"
          info="Cuántos días de castigo lleva cada penalización; RH elige las fechas"
        />
        <FieldSelect<Values>
          name="lates.periodMonths"
          label="Periodo *"
          options={PENALTY_PERIOD_OPTIONS.map(({ value, label }) => ({ value, label }))}
          info="Periodos de calendario: trimestral = ene-mar, abr-jun, jul-sep, oct-dic"
        />
        <FieldNumber<Values> name="lates.count" label="Retardos para la primera penalización del periodo *" widget="integer" hint="De 1 a 30" />
        <FieldNumber<Values> name="lates.thenEach" label="Retardos para las siguientes del mismo periodo *" widget="integer" hint="De 1 a 30" />
      </FormGroup>
      <p className="text-base-content/70 mt-2 text-sm">{example}</p>
    </SectionForm>
  );
}

// ---- Constancias ----

/** Catálogo de artículos: un renglón editable por artículo, con agregar y quitar. */
function ArticlesField({ editable }: { editable: boolean }) {
  const {
    field: { value, onChange },
    fieldState: { error },
  } = useController<SettingsSectionValues<"certificates">, "articles">({ name: "articles" });
  const articles = value ?? [];
  const set = (index: number, text: string) => onChange(articles.map((article, i) => (i === index ? text : article)));

  return (
    <FieldWrapper name="articles" label="Artículos del reglamento" info="Se eligen al crear la constancia; ej. Artículo 12, fracción III" error={error?.message}>
      <div className="flex flex-col gap-2">
        {!articles.length && <p className="text-base-content/60 text-sm">Sin artículos.</p>}
        {articles.map((article, index) => (
          <div key={index} className="flex items-center gap-2">
            <input
              aria-label={`Artículo ${index + 1}`}
              className="input input-sm w-full"
              value={article}
              maxLength={300}
              disabled={!editable}
              placeholder="Ej. Artículo 12, fracción III"
              onChange={(event) => set(index, event.target.value)}
            />
            {editable && (
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square text-error"
                aria-label={`Quitar artículo ${index + 1}`}
                onClick={() => onChange(articles.filter((_, i) => i !== index))}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
        {editable && articles.length < 200 && (
          <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => onChange([...articles, ""])}>
            <Plus className="size-4" aria-hidden="true" />
            Agregar artículo
          </button>
        )}
      </div>
    </FieldWrapper>
  );
}

export function CertificatesForm({ values, editable }: FormProps<"certificates">) {
  type Values = SettingsSectionValues<"certificates">;
  const methods = useZodForm(certificatesSchema, { defaultValues: values });
  const save = useSaveSection("certificates", "la configuración de constancias", methods.setError);
  const requireSignatures = useWatch({ control: methods.control, name: "requireSignatures" });

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(certificates) => save({ certificates })}>
      <FormGroup md={2}>
        <FieldBoolean<Values>
          name="requireSignatures"
          label="Lleva firmas"
          variant="toggle"
          info="Si está apagado, la constancia queda registrada al crearla y su PDF va directo al expediente, sin firmas"
        />
        {requireSignatures && (
          <FieldNumber<Values> name="witnesses" label="Testigos *" widget="integer" hint="De 0 a 4" info="Cuántos testigos elige RH en cada constancia" />
        )}
      </FormGroup>
      {requireSignatures && (
        <p className="text-base-content/70 text-sm">Quién firma por RH y quién autoriza a los líderes se configura en Aprobadores → Constancias.</p>
      )}
      <ArticlesField editable={editable} />
    </SectionForm>
  );
}
