"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { createDocType, updateDocType } from "@/app/actions/records-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { EXPIRES_INFO, type IDocType } from "@/lib/adminEmployees/records";
import type { ActionResponse } from "@/lib/definitions";
import {
  docTypeSchema,
  toDocTypeInput,
  toDocTypeValues,
  type DocTypeSchemaInput,
  type DocTypeSchemaType,
} from "@/schemas/records.schema";

type Values = DocTypeSchemaInput;

function DocTypeDialog({ type, onClose }: { type: IDocType | null; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(docTypeSchema, { defaultValues: toDocTypeValues(type) });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: DocTypeSchemaType) => {
    const confirmed = await modalConfirm(type ? "¿Seguro que quieres guardar el tipo de documento?" : "¿Seguro que quieres crear este tipo de documento?");
    if (!confirmed) return false;
    const input = toDocTypeInput(values);
    const res = await withLoading(type ? updateDocType(type.id, input) : createDocType(input), "Guardando tipo de documento...");
    if (!res.success) {
      // 409 de nombre repetido: se marca en su campo igual que un error de validación
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={type ? "Editar tipo de documento" : "Nuevo tipo de documento"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldText<Values> name="name" label="Nombre *" maxLength={80} info="Documento que se le pide al empleado, ej. INE o Contrato de trabajo." />
        <FieldTextarea<Values> name="description" label="Descripción" maxLength={250} rows={2} />
        <FieldBoolean<Values> name="expires" label="Vence" variant="toggle" info={EXPIRES_INFO} />
        <ConditionalRender cond={!!type}>
          <FieldBoolean<Values>
            name="active"
            label="Tipo de documento activo"
            variant="toggle"
            info="Archivado: ya no se puede agregar a un expediente. Los documentos que ya lo usan se quedan."
          />
        </ConditionalRender>
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Catálogo de tipos de documento del expediente (INE, CURP, contrato…). */
export default function DocTypesTab({
  types,
  canCreate,
  canUpdate,
}: {
  types: ActionResponse<IDocType[]>;
  canCreate: boolean;
  canUpdate: boolean;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IDocType | null | undefined>(undefined);
  const list = types.data ?? [];

  // Archivar = active false (no hay eliminar)
  const toggleActive = async (type: IDocType) => {
    const ok = await modalConfirm(
      type.active ? `"${type.name}" ya no se podrá agregar a los expedientes.` : `"${type.name}" se podrá agregar de nuevo.`,
      { title: type.active ? "¿Archivar el tipo de documento?" : "¿Reactivar el tipo de documento?", confirmText: type.active ? "Archivar" : "Reactivar" },
    );
    if (!ok) return;
    const res = await withLoading(updateDocType(type.id, { active: !type.active }), "Guardando...");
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
            Nuevo tipo de documento
          </button>
        </div>
      )}

      {!types.success ? (
        <StateMessage variant="error" message={types.message} />
      ) : !list.length ? (
        <StateMessage message="Todavía no hay tipos de documento." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Descripción</th>
                <th>Vence</th>
                <th>Estado</th>
                {canUpdate && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {list.map((type) => (
                <tr key={type.id} className="hover:bg-base-200">
                  <td className="font-medium">{type.name}</td>
                  <td className="text-sm">{type.description ?? <span className="text-base-content/40">—</span>}</td>
                  <td>
                    <span className={`badge badge-soft badge-sm ${type.expires ? "badge-warning" : "badge-neutral"}`}>{type.expires ? "Sí" : "No"}</span>
                  </td>
                  <td>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="toggle toggle-sm toggle-success"
                        checked={type.active}
                        disabled={!canUpdate}
                        aria-label={`${type.name} activo`}
                        onChange={() => toggleActive(type)}
                      />
                      <span className="text-sm">{type.active ? "Activo" : "Archivado"}</span>
                    </label>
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

      {dialog !== undefined && <DocTypeDialog type={dialog} onClose={() => setDialog(undefined)} />}
    </section>
  );
}
