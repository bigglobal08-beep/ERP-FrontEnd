"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { createPermissionType, updatePermissionType } from "@/app/actions/employee-settings-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { IPermissionType } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import {
  permissionTypeSchema,
  toPermissionTypeInput,
  toPermissionTypeValues,
  type PermissionTypeSchemaInput,
  type PermissionTypeSchemaType,
} from "@/schemas/employee-settings.schema";

type Values = PermissionTypeSchemaInput;

function PermissionTypeDialog({ type, onClose }: { type: IPermissionType | null; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(permissionTypeSchema, { defaultValues: toPermissionTypeValues(type) });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: PermissionTypeSchemaType) => {
    const confirmed = await modalConfirm(type ? "¿Seguro que quieres guardar el tipo de permiso?" : "¿Seguro que quieres crear este tipo de permiso?");
    if (!confirmed) return false;
    const input = toPermissionTypeInput(values);
    const res = await withLoading(type ? updatePermissionType(type.id, input) : createPermissionType(input), "Guardando tipo de permiso...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={type ? "Editar tipo de permiso" : "Nuevo tipo de permiso"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldText<Values> name="name" label="Nombre *" maxLength={60} info="Motivo del permiso que elige el empleado al pedirlo." />
        <FieldBoolean<Values> name="withPay" label="Con goce de sueldo" variant="toggle" info="Encendido: el día del permiso se paga. Apagado: se descuenta." />
        <FieldText<Values>
          name="prepayrollCode"
          label="Clave de prenómina"
          maxLength={10}
          className="uppercase"
          info="Clave propia de este permiso en la prenómina. Vacío = usa la de la pestaña Prenómina (falta justificada por día o RET por horas)."
        />
        <ConditionalRender cond={!!type}>
          <FieldBoolean<Values> name="active" label="Tipo de permiso activo" variant="toggle" info="Archivado: ya no se puede elegir en solicitudes nuevas." />
        </ConditionalRender>
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

export default function PermissionTypesTab({
  types,
  canCreate,
  canUpdate,
}: {
  types: ActionResponse<IPermissionType[]>;
  canCreate: boolean;
  canUpdate: boolean;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IPermissionType | null | undefined>(undefined);
  const list = types.data ?? [];

  // Archivar = active false (no hay eliminar)
  const toggleActive = async (type: IPermissionType) => {
    const ok = await modalConfirm(
      type.active ? `"${type.name}" ya no se podrá elegir en las solicitudes.` : `"${type.name}" se podrá elegir de nuevo.`,
      { title: type.active ? "¿Archivar el tipo de permiso?" : "¿Reactivar el tipo de permiso?", confirmText: type.active ? "Archivar" : "Reactivar" },
    );
    if (!ok) return;
    const res = await withLoading(updatePermissionType(type.id, { active: !type.active }), "Guardando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  return (
    <section>
      {canCreate && (
        <div className="mb-3 flex justify-end">
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog(null)}>
            <Plus className="size-4" />
            Nuevo tipo de permiso
          </button>
        </div>
      )}

      {!types.success ? (
        <StateMessage variant="error" message={types.message} />
      ) : !list.length ? (
        <StateMessage message="Todavía no hay tipos de permiso." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Con goce</th>
                <th>Clave de prenómina</th>
                <th>Activo</th>
                {canUpdate && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {list.map((type) => (
                <tr key={type.id} className="hover:bg-base-200">
                  <td className="font-medium">{type.name}</td>
                  <td>
                    <span className={`badge badge-soft badge-sm ${type.withPay ? "badge-success" : "badge-neutral"}`}>
                      {type.withPay ? "Sí" : "No"}
                    </span>
                  </td>
                  <td>{type.prepayrollCode ?? <span className="text-base-content/60">La de la configuración</span>}</td>
                  <td>
                    <input
                      type="checkbox"
                      className="toggle toggle-sm toggle-success"
                      checked={type.active}
                      disabled={!canUpdate}
                      aria-label={`${type.name} activo`}
                      onChange={() => toggleActive(type)}
                    />
                  </td>
                  {canUpdate && (
                    <td>
                      <button type="button" aria-label={`Editar ${type.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog(type)}>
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

      {dialog !== undefined && <PermissionTypeDialog type={dialog} onClose={() => setDialog(undefined)} />}
    </section>
  );
}
