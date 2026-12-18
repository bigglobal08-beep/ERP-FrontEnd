"use client";

import { useEffect, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { fetchAbsences } from "@/app/actions/absences-actions";
import {
  createAbsenceAct,
  determineAbsenceAct,
  fetchActProofs,
  updateAbsenceAct,
} from "@/app/actions/absence-acts-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldAutocomplete from "@/components/ui/form/FieldAutocomplete";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { addBusinessDays, type IAbsence } from "@/lib/adminEmployees/absences";
import {
  ABSENCE_ACT_RESULT_LABELS,
  ACT_FIELD_LABELS,
  HEARING_NOT_ENDED_TEXT,
  NEED_PROOF_FILE_TEXT,
  NOTICE_INFO,
  WITNESSES_INFO,
  type AbsenceActUpdate,
  type IAbsenceAct,
} from "@/lib/adminEmployees/absenceActs";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import {
  determineActSchema,
  editActSchema,
  raiseActSchema,
  type DetermineActSchemaInput,
  type DetermineActSchemaType,
  type EditActSchemaInput,
  type EditActSchemaType,
  type RaiseActSchemaInput,
  type RaiseActSchemaType,
} from "@/schemas/absenceAct.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";

// Faltas que se ofrecen al levantar desde la lista: las de los últimos 62 días (tope del filtro de Faltas)
const PICK_DAYS = 62;

/** Busca testigos sin el trabajador. */
const witnessSearch = (workerId: string | null) => async (search: string) =>
  (await searchEmployeeOptions(search)).filter((option) => option.value !== workerId);

const witnessHint = (witnesses: number | null) => (witnesses ? `Exactamente ${witnesses}` : undefined);

/** Faltas activas, injustificadas, sin acta y con la prenómina abierta de un empleado. */
function AbsencePicker({ today, onEmployee, onAbsences }: { today: string; onEmployee: (id: string | null) => void; onAbsences: (list: IAbsence[] | null, error?: string) => void }) {
  const form = useForm<{ employeeId: string | null }>({ defaultValues: { employeeId: null } });

  const load = async (employeeId: string | null) => {
    onEmployee(employeeId);
    if (!employeeId) return onAbsences(null);
    onAbsences([]);
    const res = await fetchAbsences({
      employeeId,
      status: "active",
      justified: false,
      from: addBusinessDays(today, -(PICK_DAYS - 1)),
      to: today,
      limit: 200,
    });
    if (!res.success) return onAbsences(null, res.message);
    onAbsences((res.data ?? []).filter((absence) => !absence.act && !absence.periodClosed));
  };

  return (
    <FormProvider {...form}>
      <FieldMany2one<{ employeeId: string | null }>
        name="employeeId"
        label="Empleado *"
        options={[]}
        loadOptions={searchEmployeeOptions}
        allowClear
        placeholder="Busca por nombre o número"
        onChange={(value) => void load(value)}
      />
    </FormProvider>
  );
}

/**
 * Levantar acta. Con absence (desde Faltas) la falta ya va elegida; sin ella (desde la lista) primero se elige el
 * empleado y luego una de sus faltas. witnesses: cuántos testigos pide la configuración (null si no se pudo leer).
 */
export function RaiseActDialog({
  absence,
  witnesses,
  today,
  onClose,
  onCreated,
}: {
  absence?: Pick<IAbsence, "id" | "date" | "employee"> | null;
  witnesses: number | null;
  today: string;
  onClose: () => void;
  onCreated: (act: IAbsenceAct) => void;
}) {
  const methods = useZodForm(raiseActSchema(witnesses), {
    defaultValues: {
      absenceId: absence?.id ?? "",
      witnessIds: [],
      fields: { noticeText: "", workerStatement: "", workerDeclinedStatement: false },
    },
  });
  const showError = useActionError(methods.setError);
  const declined = useWatch({ control: methods.control, name: "fields.workerDeclinedStatement" });
  const [workerId, setWorkerId] = useState<string | null>(absence?.employee.id ?? null);
  const [options, setOptions] = useState<IAbsence[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const onSubmit = async (values: RaiseActSchemaType) => {
    if (!(await modalConfirm("A cada firmante le llega un aviso para firmar.", { title: "¿Levantar el acta?", confirmText: "Levantar" }))) return false;
    const res = await withLoading(
      createAbsenceAct({
        absenceId: values.absenceId,
        witnessIds: values.witnessIds,
        fields: { ...values.fields, workerStatement: values.fields.workerDeclinedStatement ? "" : values.fields.workerStatement },
      }),
      "Levantando acta...",
    );
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    onCreated(res.data);
  };

  return (
    <FormDialog title="Levantar acta de inasistencia" onClose={onClose} wide>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        {absence ? (
          <p className="mb-2 text-sm">
            Falta del <span className="font-medium">{formatShortDate(absence.date)}</span> de{" "}
            <span className="font-medium">
              #{absence.employee.employeeNumber} {absence.employee.name}
            </span>
          </p>
        ) : (
          <div className="grid gap-x-3 sm:grid-cols-2">
            <AbsencePicker
              today={today}
              onEmployee={(id) => {
                setWorkerId(id);
                methods.setValue("absenceId", "");
                // El trabajador no puede ser testigo
                if (id) methods.setValue("witnessIds", methods.getValues("witnessIds").filter((witness) => witness !== id));
              }}
              onAbsences={(list, error) => {
                setOptions(list);
                setLoadError(error ?? null);
              }}
            />
            <FieldSelect<RaiseActSchemaInput>
              name="absenceId"
              label="Falta *"
              options={(options ?? []).map((item) => ({ value: item.id, label: formatShortDate(item.date) }))}
              placeholder={!workerId ? "Elige primero el empleado" : options && !options.length ? "Sin faltas para levantar acta" : "Elige la falta"}
              disabled={!options?.length}
              hint={loadError ?? `Activas, injustificadas y sin acta, de los últimos ${PICK_DAYS} días`}
            />
          </div>
        )}

        <FieldMany2many<RaiseActSchemaInput>
          name="witnessIds"
          label="Testigos *"
          info={WITNESSES_INFO}
          hint={witnessHint(witnesses)}
          options={[]}
          loadOptions={witnessSearch(workerId)}
          max={10}
          placeholder="Busca por nombre o número"
        />
        <FieldTextarea<RaiseActSchemaInput> name="fields.noticeText" label={ACT_FIELD_LABELS.noticeText} info={NOTICE_INFO} maxLength={2000} rows={3} />
        <FieldBoolean<RaiseActSchemaInput> name="fields.workerDeclinedStatement" label={ACT_FIELD_LABELS.workerDeclinedStatement} variant="toggle" />
        <FieldTextarea<RaiseActSchemaInput>
          name="fields.workerStatement"
          label={ACT_FIELD_LABELS.workerStatement}
          maxLength={4000}
          rows={4}
          disabled={declined}
        />
        <p className="text-base-content/60 text-xs">El centro de trabajo y el horario los llena el sistema; se pueden corregir en el detalle mientras nadie firme.</p>
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Levantar acta</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Editar los 5 datos y los testigos (solo mientras nadie firma). Manda solo lo que cambió. */
export function EditActDialog({
  act,
  witnesses,
  onClose,
  onSaved,
}: {
  act: IAbsenceAct;
  witnesses: number | null;
  onClose: () => void;
  onSaved: (act: IAbsenceAct) => void;
}) {
  const current = act.signatures.filter((slot) => slot.role === "witness" && slot.assignedTo).map((slot) => slot.assignedTo!);
  const methods = useZodForm(editActSchema(witnesses ?? (current.length || null)), {
    defaultValues: { witnessIds: current.map((person) => person.id), fields: { ...act.fields } },
  });
  const showError = useActionError(methods.setError);
  const declined = useWatch({ control: methods.control, name: "fields.workerDeclinedStatement" });

  const onSubmit = async (values: EditActSchemaType) => {
    const changes: AbsenceActUpdate = {};
    const sameWitnesses =
      values.witnessIds.length === current.length && values.witnessIds.every((id, index) => id === current[index]?.id);
    if (!sameWitnesses) changes.witnessIds = values.witnessIds;
    const fields = { ...values.fields, workerStatement: values.fields.workerDeclinedStatement ? "" : values.fields.workerStatement };
    const changedFields = Object.fromEntries(
      Object.entries(fields).filter(([key, value]) => act.fields[key as keyof typeof act.fields] !== value),
    );
    if (Object.keys(changedFields).length) changes.fields = changedFields;
    if (!Object.keys(changes).length) {
      onClose();
      return;
    }
    if (!(await modalConfirm("¿Seguro que quieres guardar los cambios del acta?"))) return false;
    const res = await withLoading(updateAbsenceAct(act.id, changes), "Guardando acta...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onClose();
    onSaved(res.data);
    void modalSuccess(res.message);
  };

  return (
    <FormDialog title="Editar acta" onClose={onClose} wide>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldMany2many<EditActSchemaInput>
          name="witnessIds"
          label="Testigos *"
          info={WITNESSES_INFO}
          hint={witnessHint(witnesses)}
          options={current.map(toEmployeeOption)}
          loadOptions={witnessSearch(act.employee.id)}
          max={10}
          placeholder="Busca por nombre o número"
        />
        <div className="grid gap-x-3 sm:grid-cols-2">
          <FieldText<EditActSchemaInput> name="fields.workplace" label={ACT_FIELD_LABELS.workplace} maxLength={300} />
          <FieldText<EditActSchemaInput> name="fields.schedule" label={ACT_FIELD_LABELS.schedule} maxLength={200} />
        </div>
        <FieldTextarea<EditActSchemaInput> name="fields.noticeText" label={ACT_FIELD_LABELS.noticeText} info={NOTICE_INFO} maxLength={2000} rows={3} />
        <FieldBoolean<EditActSchemaInput> name="fields.workerDeclinedStatement" label={ACT_FIELD_LABELS.workerDeclinedStatement} variant="toggle" />
        <FieldTextarea<EditActSchemaInput> name="fields.workerStatement" label={ACT_FIELD_LABELS.workerStatement} maxLength={4000} rows={4} disabled={declined} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

/**
 * Determinar el acta: justificada (pide el archivo del comprobante ya subido y su nombre, con las sugerencias del
 * catálogo) o injustificada (solo al vencer el plazo). Notas opcionales.
 */
export function DetermineDialog({ act, hearingEnded, onClose, onSaved }: { act: IAbsenceAct; hearingEnded: boolean; onClose: () => void; onSaved: (act: IAbsenceAct) => void }) {
  const canJustify = !!act.proofFile;
  const methods = useZodForm(determineActSchema, {
    defaultValues: { result: (canJustify ? "justified" : hearingEnded ? "unjustified" : undefined) as DetermineActSchemaInput["result"], proof: "", notes: "" },
  });
  const showError = useActionError(methods.setError);
  const result = useWatch({ control: methods.control, name: "result" });
  const [proofs, setProofs] = useState<string[]>([]);

  useEffect(() => {
    fetchActProofs().then((res) => {
      if (res.success) setProofs((res.data ?? []).map((proof) => proof.name));
    });
  }, []);

  const onSubmit = async (values: DetermineActSchemaType) => {
    const label = ABSENCE_ACT_RESULT_LABELS[values.result].toLowerCase();
    if (!(await modalConfirm(`El acta se concluye como ${label} y se guarda el PDF final en el expediente.`, { title: "¿Determinar el acta?", confirmText: "Determinar" }))) return false;
    const res = await withLoading(
      determineAbsenceAct(act.id, {
        result: values.result,
        proof: values.result === "justified" ? values.proof : null,
        notes: values.notes || null,
      }),
      "Concluyendo acta...",
    );
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onClose();
    onSaved(res.data);
    void modalSuccess(res.message);
  };

  return (
    <FormDialog title="Determinar el acta" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldRadio<DetermineActSchemaInput>
          name="result"
          label="Resultado *"
          orientation="horizontal"
          options={[
            { value: "justified", label: ABSENCE_ACT_RESULT_LABELS.justified, disabled: !canJustify },
            { value: "unjustified", label: ABSENCE_ACT_RESULT_LABELS.unjustified, disabled: !hearingEnded },
          ]}
        />
        {(!canJustify || !hearingEnded) && (
          <ul className="text-base-content/60 -mt-1 mb-1 list-inside list-disc text-xs">
            {!canJustify && <li>Justificada: {NEED_PROOF_FILE_TEXT.toLowerCase()}</li>}
            {!hearingEnded && <li>Injustificada: {HEARING_NOT_ENDED_TEXT.toLowerCase()}</li>}
          </ul>
        )}
        <ConditionalRender cond={result === "justified"}>
          <FieldAutocomplete<DetermineActSchemaInput>
            name="proof"
            label="Comprobante presentado *"
            options={proofs}
            maxLength={200}
            placeholder="Ej. Receta del IMSS"
          />
        </ConditionalRender>
        <FieldTextarea<DetermineActSchemaInput> name="notes" label="Notas" maxLength={1000} rows={2} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2" disabled={!canJustify && !hearingEnded}>
          Determinar
        </button>
      </FormLayout>
    </FormDialog>
  );
}
