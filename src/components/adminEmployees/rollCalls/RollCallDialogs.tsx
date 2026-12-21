"use client";

import { Lock, Siren, UserPlus } from "lucide-react";
import { useWatch } from "react-hook-form";
import { addRollCallPerson } from "@/app/actions/visitors-actions";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  ROLL_CALL_NOTES_MAX,
  ROLL_CALL_TYPE_LABELS,
  ROLL_CALL_TYPES,
  VISITOR_NAME_MAX,
  type IRollCall,
  type RollCallPersonInput,
  type RollCallType,
} from "@/lib/adminEmployees/visitors";
import {
  addRollCallPersonSchema,
  closeRollCallSchema,
  defaultRollCallPerson,
  startRollCallSchema,
  type AddRollCallPersonSchemaInput,
  type AddRollCallPersonSchemaType,
  type CloseRollCallSchemaInput,
  type CloseRollCallSchemaType,
  type StartRollCallSchemaInput,
  type StartRollCallSchemaType,
} from "@/schemas/visitor.schema";
import { searchEmployeeOptions } from "../employeeOptions";

const TYPE_OPTIONS = ROLL_CALL_TYPES.map((type) => ({ value: type, label: ROLL_CALL_TYPE_LABELS[type] }));

type FormProps<T> = { onClose: () => void; onSubmit: (values: T) => Promise<false | void> };

/** Iniciar (o, con initial, cambiar tipo y notas de uno abierto). */
export function RollCallTypeDialog({
  initial,
  onClose,
  onSubmit,
}: FormProps<StartRollCallSchemaType> & { initial?: { type: RollCallType; notes: string } }) {
  const methods = useZodForm(startRollCallSchema, { defaultValues: initial ?? { type: "drill", notes: "" } });
  return (
    <FormDialog title={initial ? "Editar pase de lista" : "Iniciar pase de lista"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldRadio<StartRollCallSchemaInput> name="type" label="Tipo" orientation="horizontal" options={TYPE_OPTIONS} />
        <FieldTextarea<StartRollCallSchemaInput>
          name="notes"
          label="Notas"
          rows={3}
          maxLength={ROLL_CALL_NOTES_MAX}
          placeholder="Ej. Simulacro de sismo programado"
        />
        {!initial && <p className="text-base-content/70 text-sm">Se tomará la lista de quién está dentro en este momento.</p>}
        <div className="mt-2 flex justify-end">
          <button type="submit" className={`btn btn-sm ${initial ? "btn-neutral" : "btn-error"}`}>
            {!initial && <Siren className="size-4" aria-hidden="true" />}
            {initial ? "Guardar" : "Iniciar pase de lista"}
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}

/**
 * Agregar a alguien que falta: un empleado o una persona con nota (ej. contratista). Llama al back aquí para marcar
 * sus errores en el campo (ej. "X ya está en la lista"); onAdded recibe el pase de lista actualizado.
 */
export function AddPersonDialog({
  rollCallId,
  onClose,
  onAdded,
  onClosedElsewhere,
}: {
  rollCallId: string;
  onClose: () => void;
  onAdded: (rollCall: IRollCall) => void;
  // 409: alguien más ya lo cerró
  onClosedElsewhere: (message: string) => void;
}) {
  const methods = useZodForm(addRollCallPersonSchema, { defaultValues: defaultRollCallPerson });
  const showError = useActionError(methods.setError);
  const mode = useWatch({ control: methods.control, name: "mode" });

  const onSubmit = async (values: AddRollCallPersonSchemaType) => {
    const body: RollCallPersonInput =
      values.mode === "employee"
        ? { employeeId: values.employeeId!, checked: values.checked }
        : { name: values.name, note: values.note, checked: values.checked };
    const res = await withLoading(addRollCallPerson(rollCallId, body), "Agregando...");
    if (!res.success || !res.data) {
      if (res.status === 409) {
        onClose();
        onClosedElsewhere(res.message);
        return;
      }
      await showError(res);
      return false;
    }
    onClose();
    onAdded(res.data);
    await modalSuccess(res.message);
  };

  return (
    <FormDialog title="Agregar persona" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldRadio<AddRollCallPersonSchemaInput>
          name="mode"
          label="Quién"
          orientation="horizontal"
          options={[
            { value: "employee", label: "Un empleado" },
            { value: "other", label: "Otra persona" },
          ]}
        />
        {mode === "employee" ? (
          <FieldMany2one<AddRollCallPersonSchemaInput>
            name="employeeId"
            label="Empleado *"
            options={[]}
            loadOptions={searchEmployeeOptions}
            placeholder="Busca por nombre o número"
          />
        ) : (
          <>
            <FieldText<AddRollCallPersonSchemaInput> name="name" label="Nombre *" maxLength={VISITOR_NAME_MAX} />
            <FieldText<AddRollCallPersonSchemaInput>
              name="note"
              label="Nota"
              maxLength={120}
              placeholder="Ej. Contratista de mantenimiento"
            />
          </>
        )}
        <FieldBoolean<AddRollCallPersonSchemaInput> name="checked" label="Ya está presente" />
        <div className="mt-2 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm">
            <UserPlus className="size-4" aria-hidden="true" />
            Agregar
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}

/** Cerrar: notas finales. Ya no se podrá modificar; si faltan personas, la advertencia en rojo. */
export function CloseRollCallDialog({
  missing,
  initialNotes,
  onClose,
  onSubmit,
}: FormProps<CloseRollCallSchemaType> & { missing: number; initialNotes: string }) {
  const methods = useZodForm(closeRollCallSchema, { defaultValues: { notes: initialNotes } });
  return (
    <FormDialog title="Cerrar pase de lista" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        {missing > 0 && (
          <div role="alert" className="alert alert-error alert-soft mb-2">
            Quedan {missing} {missing === 1 ? "persona" : "personas"} sin localizar.
          </div>
        )}
        <FieldTextarea<CloseRollCallSchemaInput>
          name="notes"
          label="Notas finales"
          rows={3}
          maxLength={ROLL_CALL_NOTES_MAX}
          placeholder="Ej. Todos localizados en el punto de reunión 2"
        />
        <p className="text-base-content/70 text-sm">Ya no se podrá modificar.</p>
        <div className="mt-2 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm">
            <Lock className="size-4" aria-hidden="true" />
            Cerrar pase de lista
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}
