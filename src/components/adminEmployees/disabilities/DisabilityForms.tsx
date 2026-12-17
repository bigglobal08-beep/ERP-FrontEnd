"use client";

import { useWatch, type Control, type FieldPath, type FieldValues } from "react-hook-form";
import {
  addDisabilitySheet,
  createDisability,
  dischargeDisability,
  updateDisability,
  updateDisabilitySheet,
} from "@/app/actions/disabilities-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  CATEGORY_INFO,
  DISABILITY_CATEGORY_LABELS,
  DISABILITY_SHEET_TYPE_LABELS,
  daysText,
  FOLIO_INFO,
  LOCKED_INFO,
  NOTES_INFO,
  rangeDays,
  toOptions,
  type DisabilitySheetInput,
  type DisabilitySheetType,
  type DisabilityUpdate,
  type IDisability,
  type IDisabilitySheet,
} from "@/lib/adminEmployees/disabilities";
import {
  disabilityDischargeSchema,
  disabilityHeaderSchema,
  disabilitySchema,
  disabilitySheetSchema,
  type DisabilityDischargeSchemaInput,
  type DisabilityDischargeSchemaType,
  type DisabilityHeaderSchemaInput,
  type DisabilityHeaderSchemaType,
  type DisabilitySchemaInput,
  type DisabilitySchemaType,
  type DisabilitySheetSchemaInput,
  type DisabilitySheetSchemaType,
} from "@/schemas/disability.schema";
import { searchEmployeeOptions } from "../employeeOptions";

const CATEGORY_OPTIONS = toOptions(DISABILITY_CATEGORY_LABELS);
const TYPE_OPTIONS = toOptions(DISABILITY_SHEET_TYPE_LABELS);
const SHEET_FIELDS = ["folio", "type", "from", "to"];

// Los errores de la hoja pueden llegar como sheet.folio o como folio: en el registro van a los campos de la hoja
const toSheetField = (field: string) => (SHEET_FIELDS.includes(field) ? `sheet.${field}` : field);
// En agregar o corregir hoja, al revés
const fromSheetField = (field: string) => field.replace(/^sheet\./, "");

/** "{n} días" en vivo bajo las fechas de una hoja. */
function LiveDays<T extends FieldValues>({ control, from, to }: { control: Control<T>; from: FieldPath<T>; to: FieldPath<T> }) {
  const [start, end] = useWatch({ control, name: [from, to] }) as [string | null, string | null];
  const days = rangeDays(start, end);
  return <p className="text-base-content/70 -mt-1 mb-1 text-sm">{days ? daysText(days) : "Elige del y al para ver los días"}</p>;
}

/** Registrar: empleado, ramo, notas y la primera hoja. Al guardar abre el detalle para subir el archivo. */
export function RegisterDisabilityDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (disability: IDisability) => void }) {
  const methods = useZodForm(disabilitySchema, {
    defaultValues: { employeeId: "", category: "", notes: "", sheet: { folio: "", type: "initial", from: "", to: "" } },
  });
  const showError = useActionError(methods.setError, toSheetField);

  const onSubmit = async (values: DisabilitySchemaType) => {
    if (!(await modalConfirm("¿Seguro que quieres registrar la incapacidad?"))) return false;
    const res = await withLoading(
      createDisability({
        employeeId: values.employeeId,
        category: values.category,
        notes: values.notes || null,
        sheet: values.sheet as DisabilitySheetInput,
      }),
      "Registrando incapacidad...",
    );
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(res.message || "Incapacidad registrada");
    onCreated(res.data);
  };

  return (
    <FormDialog title="Registrar incapacidad" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldMany2one<DisabilitySchemaInput>
          name="employeeId"
          label="Empleado *"
          options={[]}
          loadOptions={searchEmployeeOptions}
          placeholder="Busca por nombre o número"
        />
        <FieldSelect<DisabilitySchemaInput> name="category" label="Ramo *" info={CATEGORY_INFO} options={CATEGORY_OPTIONS} placeholder="Elige el ramo" />
        <FieldTextarea<DisabilitySchemaInput> name="notes" label="Notas" info={NOTES_INFO} maxLength={1000} rows={2} />

        <fieldset className="border-base-300 rounded-box mt-2 border px-3 pb-2">
          <legend className="px-1 text-sm font-semibold">Primera hoja</legend>
          <div className="grid gap-x-3 sm:grid-cols-2">
            <FieldText<DisabilitySchemaInput> name="sheet.folio" label="Folio *" info={FOLIO_INFO} maxLength={30} className="uppercase" />
            <FieldSelect<DisabilitySchemaInput> name="sheet.type" label="Tipo *" options={TYPE_OPTIONS} />
            <FieldDate<DisabilitySchemaInput> name="sheet.from" label="Del *" />
            <FieldDate<DisabilitySchemaInput> name="sheet.to" label="Al *" />
          </div>
          <LiveDays control={methods.control} from="sheet.from" to="sheet.to" />
        </fieldset>

        <button type="submit" className="btn btn-neutral btn-sm mt-2">Registrar</button>
      </FormLayout>
    </FormDialog>
  );
}

/**
 * Agregar hoja (sheet = null: tipo Subsecuente y "Del" sugerido) o corregirla (manda solo lo que cambió; con locked
 * las fechas no se mueven).
 */
export function SheetDialog({
  disability,
  sheet,
  suggestedFrom,
  onClose,
  onSaved,
}: {
  disability: IDisability;
  sheet: IDisabilitySheet | null;
  // Día siguiente al último "Al"
  suggestedFrom: string;
  onClose: () => void;
  onSaved: (disability: IDisability) => void;
}) {
  const methods = useZodForm(disabilitySheetSchema, {
    defaultValues: sheet
      ? { folio: sheet.folio, type: sheet.type, from: sheet.from, to: sheet.to }
      : { folio: "", type: "subsequent" satisfies DisabilitySheetType, from: suggestedFrom, to: "" },
  });
  const showError = useActionError(methods.setError, fromSheetField);
  const locked = !!sheet?.locked;

  const onSubmit = async (values: DisabilitySheetSchemaType) => {
    const input = values as DisabilitySheetInput;
    let request;
    if (sheet) {
      const changes: Partial<DisabilitySheetInput> = {};
      if (input.folio !== sheet.folio) changes.folio = input.folio;
      if (input.type !== sheet.type) changes.type = input.type;
      if (!locked && input.from !== sheet.from) changes.from = input.from;
      if (!locked && input.to !== sheet.to) changes.to = input.to;
      if (!Object.keys(changes).length) {
        onClose();
        return;
      }
      if (!(await modalConfirm(`¿Seguro que quieres corregir la hoja ${sheet.folio}?`))) return false;
      request = withLoading(updateDisabilitySheet(disability.id, sheet.id, changes), "Guardando hoja...");
    } else {
      if (!(await modalConfirm("¿Seguro que quieres agregar la hoja?"))) return false;
      request = withLoading(addDisabilitySheet(disability.id, input), "Agregando hoja...");
    }
    const res = await request;
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onClose();
    onSaved(res.data);
    void modalSuccess(res.message);
  };

  return (
    <FormDialog title={sheet ? `Corregir hoja ${sheet.folio}` : "Agregar hoja"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <FieldText<DisabilitySheetSchemaInput> name="folio" label="Folio *" info={FOLIO_INFO} maxLength={30} className="uppercase" />
          <FieldSelect<DisabilitySheetSchemaInput> name="type" label="Tipo *" options={TYPE_OPTIONS} />
          <FieldDate<DisabilitySheetSchemaInput> name="from" label="Del *" disabled={locked} info={locked ? LOCKED_INFO : undefined} />
          <FieldDate<DisabilitySheetSchemaInput> name="to" label="Al *" disabled={locked} info={locked ? LOCKED_INFO : undefined} />
        </div>
        <LiveDays control={methods.control} from="from" to="to" />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">{sheet ? "Guardar" : "Agregar"}</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Editar ramo y notas (manda solo lo que cambió). */
export function EditHeaderDialog({
  disability,
  onClose,
  onSaved,
}: {
  disability: IDisability;
  onClose: () => void;
  onSaved: (disability: IDisability) => void;
}) {
  const methods = useZodForm(disabilityHeaderSchema, { defaultValues: { category: disability.category, notes: disability.notes ?? "" } });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: DisabilityHeaderSchemaType) => {
    const changes: DisabilityUpdate = {};
    if (values.category !== disability.category) changes.category = values.category;
    if ((values.notes || null) !== disability.notes) changes.notes = values.notes || null;
    if (!Object.keys(changes).length) {
      onClose();
      return;
    }
    if (!(await modalConfirm("¿Seguro que quieres guardar los cambios?"))) return false;
    const res = await withLoading(updateDisability(disability.id, changes), "Guardando incapacidad...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onClose();
    onSaved(res.data);
    void modalSuccess(res.message);
  };

  return (
    <FormDialog title="Editar incapacidad" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldSelect<DisabilityHeaderSchemaInput> name="category" label="Ramo *" info={CATEGORY_INFO} options={CATEGORY_OPTIONS} />
        <FieldTextarea<DisabilityHeaderSchemaInput> name="notes" label="Notas" info={NOTES_INFO} maxLength={1000} rows={3} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Dar de alta: día en que regresa a trabajar (sugerido: el siguiente al último "Al") y notas. */
export function DischargeDialog({
  disability,
  suggestedDate,
  onClose,
  onSaved,
}: {
  disability: IDisability;
  suggestedDate: string;
  onClose: () => void;
  onSaved: (disability: IDisability) => void;
}) {
  const methods = useZodForm(disabilityDischargeSchema, { defaultValues: { date: suggestedDate, notes: "" } });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: DisabilityDischargeSchemaType) => {
    if (!(await modalConfirm("Después ya no se pueden agregar hojas. ¿Seguro que quieres dar de alta?"))) return false;
    const res = await withLoading(dischargeDisability(disability.id, { date: values.date, notes: values.notes || null }), "Dando de alta...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onClose();
    onSaved(res.data);
    void modalSuccess(res.message);
  };

  return (
    <FormDialog title="Dar de alta" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldDate<DisabilityDischargeSchemaInput> name="date" label="Regresa a trabajar el *" />
        <FieldTextarea<DisabilityDischargeSchemaInput> name="notes" label="Notas" maxLength={1000} rows={2} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Dar de alta</button>
      </FormLayout>
    </FormDialog>
  );
}
