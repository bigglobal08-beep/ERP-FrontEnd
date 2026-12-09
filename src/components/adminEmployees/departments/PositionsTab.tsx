"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { createPosition, updatePosition } from "@/app/actions/employees-actions";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { IDepartment, IPosition } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import {
  changedFields,
  positionSchema,
  toPositionInput,
  toPositionValues,
  type PositionSchemaInput,
  type PositionSchemaType,
} from "@/schemas/employee.schema";

type Values = PositionSchemaInput;

function PositionDialog({
  position,
  departments,
  fieldAccess,
  onClose,
}: {
  position: IPosition | null;
  departments: IDepartment[];
  fieldAccess: FieldAccess;
  onClose: () => void;
}) {
  const router = useRouter();
  const initialValues = toPositionValues(position);
  // Nombre oculto por permiso (llega en null): relleno para poder guardar lo demás; no se manda
  if (position && fieldAccess.name === "hidden") initialValues.name = "(oculto)";
  const methods = useZodForm(positionSchema, { defaultValues: initialValues });
  const showError = useActionError(methods.setError);
  // Solo departamentos activos, más el que ya tenía (aunque esté archivado)
  const departmentOptions = departments
    .filter((department) => department.active || department.id === position?.departmentId)
    .map((department) => ({ value: department.id, label: department.active ? department.name : `${department.name} (archivado)` }));

  const onSubmit = async (values: PositionSchemaType) => {
    const input = toPositionInput(values);
    // Solo lo que cambió (si lo guardado ya no pasa la validación, va todo lo permitido)
    const saved = positionSchema.safeParse(initialValues);
    const body = position ? changedFields(input, saved.success ? toPositionInput(saved.data) : null, Object.keys(fieldAccess)) : input;
    if (position && !Object.keys(body).length) return onClose();
    const confirmed = await modalConfirm(position ? "¿Seguro que quieres guardar el puesto?" : "¿Seguro que quieres crear este puesto?");
    if (!confirmed) return false;
    const res = await withLoading(position ? updatePosition(position.id, body) : createPosition(input), "Guardando puesto...");
    if (!res.success) {
      // Nombre repetido en el departamento (409 con campo): en su campo. Con empleados activos: el mensaje
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={position ? "Editar puesto" : "Nuevo puesto"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false} fieldAccess={fieldAccess}>
        <FieldText<Values> name="name" label="Nombre *" maxLength={80} hint="Se puede repetir solo en departamentos distintos" />
        <FieldMany2one<Values> name="departmentId" label="Departamento *" options={departmentOptions} />
        <FieldTextarea<Values> name="description" label="Descripción" maxLength={250} />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

export default function PositionsTab({
  positions,
  departments,
  canCreate,
  canUpdate,
  fieldAccess,
}: {
  positions: ActionResponse<IPosition[]>;
  departments: IDepartment[];
  canCreate: boolean;
  canUpdate: boolean;
  fieldAccess: FieldAccess;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IPosition | null | undefined>(undefined);
  const [departmentId, setDepartmentId] = useState("");
  const list = (positions.data ?? []).filter((position) => !departmentId || position.departmentId === departmentId);
  const canArchive = canUpdate && !fieldAccess.active;

  // Archivar = active false. Con empleados activos en el puesto el back responde 409 con el motivo
  const toggleActive = async (position: IPosition) => {
    const ok = await modalConfirm(
      position.active ? `"${position.name}" ya no se podrá elegir para empleados nuevos.` : `"${position.name}" se podrá elegir de nuevo.`,
      { title: position.active ? "¿Archivar el puesto?" : "¿Reactivar el puesto?", confirmText: position.active ? "Archivar" : "Reactivar" },
    );
    if (!ok) return;
    const res = await withLoading(updatePosition(position.id, { active: !position.active }), "Guardando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <select
          aria-label="Filtrar por departamento"
          className="select select-sm w-56"
          value={departmentId}
          onChange={(event) => setDepartmentId(event.target.value)}
        >
          <option value="">Departamento: todos</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
        {canCreate && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog(null)}>
            <Plus className="size-4" />
            Nuevo puesto
          </button>
        )}
      </div>

      {!positions.success ? (
        <StateMessage variant="error" message={positions.message} />
      ) : !list.length ? (
        <StateMessage message={departmentId ? "Este departamento no tiene puestos." : "Todavía no hay puestos."} />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                {fieldAccess.departmentId !== "hidden" && <th>Departamento</th>}
                <th>Estado</th>
                {canUpdate && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {list.map((position) => (
                <tr key={position.id} className="hover:bg-base-200">
                  <td className="font-medium">
                    {position.name}
                    {position.description && <p className="text-base-content/60 text-xs font-normal">{position.description}</p>}
                  </td>
                  {fieldAccess.departmentId !== "hidden" && <td>{position.departmentName ?? "-"}</td>}
                  <td>
                    {canArchive ? (
                      <input
                        type="checkbox"
                        className="toggle toggle-sm toggle-success"
                        checked={position.active}
                        aria-label={`${position.name} activo`}
                        onChange={() => toggleActive(position)}
                      />
                    ) : (
                      <StatusBadge active={position.active} />
                    )}
                  </td>
                  {canUpdate && (
                    <td>
                      <button type="button" aria-label={`Editar ${position.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog(position)}>
                        <Pencil className="size-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog !== undefined && (
        <PositionDialog position={dialog} departments={departments} fieldAccess={fieldAccess} onClose={() => setDialog(undefined)} />
      )}
    </section>
  );
}
