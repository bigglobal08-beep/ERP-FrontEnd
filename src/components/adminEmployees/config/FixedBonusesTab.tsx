"use client";

import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useFormState } from "react-hook-form";
import { createFixedBonus, setFixedBonusAssignments, updateFixedBonus } from "@/app/actions/benefits-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { pesos, type IFixedBonus } from "@/lib/adminEmployees/benefits";
import type { ActionResponse } from "@/lib/definitions";
import {
  fixedBonusAssignmentsSchema,
  fixedBonusSchema,
  toAssignmentInput,
  toAssignmentValues,
  toFixedBonusValues,
  type FixedBonusAssignmentsInput,
  type FixedBonusAssignmentsType,
  type FixedBonusSchemaInput,
  type FixedBonusSchemaType,
} from "@/schemas/fixed-bonus.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";

/** Alta y edición de un bono fijo. 409 = ya existe uno con ese nombre (lo muestra showError). */
function FixedBonusDialog({ bonus, onClose }: { bonus: IFixedBonus | null; onClose: () => void }) {
  type Values = FixedBonusSchemaInput;
  const router = useRouter();
  const methods = useZodForm(fixedBonusSchema, { defaultValues: toFixedBonusValues(bonus) });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: FixedBonusSchemaType) => {
    if (!(await modalConfirm(bonus ? "¿Seguro que quieres guardar el bono?" : "¿Seguro que quieres crear este bono?")))
      return false;
    const res = await withLoading(bonus ? updateFixedBonus(bonus.id, values) : createFixedBonus(values), "Guardando bono...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={bonus ? "Editar bono fijo" : "Nuevo bono fijo"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldText<Values> name="name" label="Nombre *" maxLength={60} placeholder="Ej. Responsabilidad de llaves" />
        <FieldNumber<Values>
          name="amount"
          label="Monto por periodo *"
          widget="monetary"
          info="Monto por periodo de nómina. A cada asignado se le puede poner uno propio."
        />
        <FieldBoolean<Values>
          name="requiresLocation"
          label="Pide ubicación"
          variant="toggle"
          info="Cada asignado lleva una ubicación (ej. llaves: qué bodega)."
        />
        <ConditionalRender cond={!!bonus}>
          <FieldBoolean<Values>
            name="active"
            label="Bono activo"
            variant="toggle"
            info="Archivado: ya no se paga ni sale en Bonos y vales."
          />
        </ConditionalRender>
        <button type="submit" className="btn btn-neutral btn-sm mt-2">
          Guardar
        </button>
      </FormLayout>
    </FormDialog>
  );
}

/** Error general de la lista (un 400 del back): va arriba de la tabla. */
function AssignmentsError({ message }: { message: string | null }) {
  const { errors } = useFormState<FixedBonusAssignmentsInput>({ name: "assignments" });
  const text = message ?? errors.assignments?.message ?? errors.assignments?.root?.message;
  return text ? (
    <div role="alert" className="alert alert-error alert-soft mb-2 text-sm">
      {text}
    </div>
  ) : null;
}

/**
 * Asignados de un bono (modal ancho: el proyecto no tiene drawer). Empleado (activos), monto (vacío = el del bono) y
 * ubicación si el bono la pide. Se guarda la lista completa.
 */
function AssignmentsDialog({ bonus, editable, onClose }: { bonus: IFixedBonus; editable: boolean; onClose: () => void }) {
  type Values = FixedBonusAssignmentsInput;
  const router = useRouter();
  const methods = useZodForm(fixedBonusAssignmentsSchema(bonus.requiresLocation), { defaultValues: toAssignmentValues(bonus) });
  const { fields, append, remove } = useFieldArray<Values, "assignments">({ control: methods.control, name: "assignments" });
  const [serverError, setServerError] = useState<string | null>(null);
  // Nombres de los ya asignados para sus selectores
  const known = bonus.assignments.flatMap((item) => (item.employee ? [toEmployeeOption(item.employee)] : []));

  const onSubmit = async (values: FixedBonusAssignmentsType) => {
    if (!(await modalConfirm(`¿Seguro que quieres guardar los asignados de "${bonus.name}"?`))) return false;
    setServerError(null);
    const res = await withLoading(
      setFixedBonusAssignments(bonus.id, toAssignmentInput(values, bonus.requiresLocation)),
      "Guardando asignados...",
    );
    if (!res.success) {
      // 400 (empleado inactivo, falta la ubicación...): el mensaje va arriba de la tabla
      if (res.status === 400) setServerError(res.message);
      else {
        await modalError(res.message);
        if (res.status === 403 || res.status === 404) router.refresh();
      }
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={`Asignados · ${bonus.name}`} onClose={onClose} wide>
      <FormLayout
        methods={methods}
        onSubmit={onSubmit}
        errorMode="inline"
        guardUnsaved={false}
        readMode={editable ? undefined : true}
        canEdit={editable}
      >
        <AssignmentsError message={serverError} />
        {!fields.length ? (
          <p className="text-base-content/60 mb-2 text-sm">Sin asignados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Empleado</th>
                  <th className="w-44">Monto</th>
                  {bonus.requiresLocation && <th className="w-52">Ubicación *</th>}
                  {editable && <th className="w-10" />}
                </tr>
              </thead>
              <tbody>
                {fields.map((field, index) => (
                  <tr key={field.id} className="align-top">
                    <td className="min-w-60">
                      <FieldMany2one<Values>
                        name={`assignments.${index}.employeeId`}
                        options={known}
                        loadOptions={searchEmployeeOptions}
                        placeholder="Buscar empleado..."
                      />
                    </td>
                    <td>
                      <FieldNumber<Values>
                        name={`assignments.${index}.amount`}
                        widget="monetary"
                        placeholder={pesos(bonus.amount)}
                      />
                    </td>
                    {bonus.requiresLocation && (
                      <td>
                        <FieldText<Values> name={`assignments.${index}.location`} maxLength={80} placeholder="Ej. Bodega 1" />
                      </td>
                    )}
                    {editable && (
                      <td className="pt-4">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-square text-error"
                          aria-label={`Quitar asignado ${index + 1}`}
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
        <p className="text-base-content/60 text-xs">Monto vacío = el del bono ({pesos(bonus.amount)}).</p>
        {editable && (
          <div className="mt-2 flex flex-wrap justify-between gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => append({ employeeId: "", amount: null, location: "" })}
              disabled={fields.length >= 1000}
            >
              <Plus className="size-4" aria-hidden="true" />
              Agregar empleado
            </button>
            <button type="submit" className="btn btn-neutral btn-sm">
              Guardar
            </button>
          </div>
        )}
      </FormLayout>
    </FormDialog>
  );
}

/** Catálogo de bonos fijos (como Tipos de permiso): lista, alta y edición en modal, archivar y asignados. */
export default function FixedBonusesTab({
  bonuses,
  canCreate,
  canUpdate,
}: {
  bonuses: ActionResponse<IFixedBonus[]>;
  canCreate: boolean;
  canUpdate: boolean;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IFixedBonus | null | undefined>(undefined);
  const [assigning, setAssigning] = useState<IFixedBonus | null>(null);
  const list = bonuses.data ?? [];

  // Archivar = active false (no hay eliminar)
  const toggleActive = async (bonus: IFixedBonus) => {
    const ok = await modalConfirm(
      bonus.active ? `"${bonus.name}" ya no se pagará desde los periodos abiertos.` : `"${bonus.name}" se pagará de nuevo.`,
      {
        title: bonus.active ? "¿Archivar el bono?" : "¿Reactivar el bono?",
        confirmText: bonus.active ? "Archivar" : "Reactivar",
      },
    );
    if (!ok) return;
    const res = await withLoading(updateFixedBonus(bonus.id, { active: !bonus.active }), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <section>
      {canCreate && (
        <div className="mb-3 flex justify-end">
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog(null)}>
            <Plus className="size-4" />
            Nuevo bono fijo
          </button>
        </div>
      )}

      {!bonuses.success ? (
        <StateMessage variant="error" message={bonuses.message} />
      ) : !list.length ? (
        <StateMessage message="Todavía no hay bonos fijos." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                <th className="text-right">Monto por periodo</th>
                <th>Pide ubicación</th>
                <th className="text-right">Asignados</th>
                <th>Activo</th>
                <th className="w-24" />
              </tr>
            </thead>
            <tbody>
              {list.map((bonus) => (
                <tr key={bonus.id} className="hover:bg-base-200">
                  <td className="font-medium">{bonus.name}</td>
                  <td className="text-right tabular-nums">{pesos(bonus.amount)}</td>
                  <td>
                    <span className={`badge badge-soft badge-sm ${bonus.requiresLocation ? "badge-info" : "badge-neutral"}`}>
                      {bonus.requiresLocation ? "Sí" : "No"}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{bonus.assignments.length}</td>
                  <td>
                    <input
                      type="checkbox"
                      className="toggle toggle-sm toggle-success"
                      checked={bonus.active}
                      disabled={!canUpdate}
                      aria-label={`${bonus.name} activo`}
                      onChange={() => toggleActive(bonus)}
                    />
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        aria-label={`Asignados de ${bonus.name}`}
                        title="Asignados"
                        className="btn btn-ghost btn-xs btn-square"
                        onClick={() => setAssigning(bonus)}
                      >
                        <Users className="size-4" />
                      </button>
                      {canUpdate && (
                        <button
                          type="button"
                          aria-label={`Editar ${bonus.name}`}
                          className="btn btn-ghost btn-xs btn-square"
                          onClick={() => setDialog(bonus)}
                        >
                          <Pencil className="size-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog !== undefined && <FixedBonusDialog bonus={dialog} onClose={() => setDialog(undefined)} />}
      {assigning && (
        <AssignmentsDialog key={assigning.id} bonus={assigning} editable={canUpdate} onClose={() => setAssigning(null)} />
      )}
    </section>
  );
}
