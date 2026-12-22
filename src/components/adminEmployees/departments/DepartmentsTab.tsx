"use client";

import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { createDepartment, updateDepartment } from "@/app/actions/employees-actions";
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
import type { IDepartment, IEmployeeRef } from "@/lib/adminEmployees/interface";
import type { ActionResponse } from "@/lib/definitions";
import {
  changedFields,
  departmentSchema,
  toDepartmentInput,
  toDepartmentValues,
  type DepartmentSchemaInput,
  type DepartmentSchemaType,
} from "@/schemas/employee.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";

type Values = DepartmentSchemaInput;

const employeeText = (ref: IEmployeeRef | null) => (ref ? `${ref.name} #${ref.employeeNumber}` : "-");

function DepartmentDialog({
  department,
  fieldAccess,
  onClose,
}: {
  department: IDepartment | null;
  fieldAccess: FieldAccess;
  onClose: () => void;
}) {
  const router = useRouter();
  const initialValues = toDepartmentValues(department);
  // Nombre oculto por permiso (llega en null): relleno para poder guardar lo demás; no se manda
  if (department && fieldAccess.name === "hidden") initialValues.name = "(oculto)";
  const methods = useZodForm(departmentSchema, { defaultValues: initialValues });
  const showError = useActionError(methods.setError);
  // Para mostrar el nombre del líder, el gerente y el subgerente ya guardados
  const known = [department?.leader, department?.manager, department?.subManager].filter((ref): ref is IEmployeeRef => !!ref).map(toEmployeeOption);

  const onSubmit = async (values: DepartmentSchemaType) => {
    const input = toDepartmentInput(values);
    // Solo lo que cambió (si lo guardado ya no pasa la validación, va todo lo permitido)
    const saved = departmentSchema.safeParse(initialValues);
    const body = department ? changedFields(input, saved.success ? toDepartmentInput(saved.data) : null, Object.keys(fieldAccess)) : input;
    if (department && !Object.keys(body).length) return onClose();
    const confirmed = await modalConfirm(department ? "¿Seguro que quieres guardar el departamento?" : "¿Seguro que quieres crear este departamento?");
    if (!confirmed) return false;
    const res = await withLoading(department ? updateDepartment(department.id, body) : createDepartment(input), "Guardando departamento...");
    if (!res.success) {
      // Nombre repetido (409): en su campo
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={department ? "Editar departamento" : "Nuevo departamento"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false} fieldAccess={fieldAccess}>
        <FieldText<Values> name="name" label="Nombre *" maxLength={80} />
        <FieldTextarea<Values> name="description" label="Descripción" maxLength={250} />
        <FieldMany2one<Values>
          name="leaderEmployeeId"
          label="Líder"
          options={known}
          loadOptions={searchEmployeeOptions}
          allowClear
          placeholder="Buscar por nombre o número"
          info="Autoriza las incidencias (permisos, vacaciones, horas extras) de su departamento. Las incidencias del propio líder las autoriza el aprobador de líderes de la Configuración."
        />
        <FieldMany2one<Values>
          name="managerEmployeeId"
          label="Gerente"
          options={known}
          loadOptions={searchEmployeeOptions}
          allowClear
          placeholder="Buscar por nombre o número"
          info="Va debajo del líder. También autoriza las incidencias de su departamento. Debe ser otra persona."
        />
        <FieldMany2one<Values>
          name="subManagerEmployeeId"
          label="Subgerente"
          options={known}
          loadOptions={searchEmployeeOptions}
          allowClear
          placeholder="Buscar por nombre o número"
          info="Va debajo del gerente. También autoriza las incidencias de su departamento. Debe ser otra persona."
        />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

export default function DepartmentsTab({
  departments,
  canCreate,
  canUpdate,
  fieldAccess,
}: {
  departments: ActionResponse<IDepartment[]>;
  canCreate: boolean;
  canUpdate: boolean;
  fieldAccess: FieldAccess;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IDepartment | null | undefined>(undefined);
  const list = departments.data ?? [];
  const show = (field: string) => fieldAccess[field] !== "hidden";
  const canArchive = canUpdate && !fieldAccess.active;

  // Archivar = active false (no hay eliminar). Con empleados activos el back responde 409 con el motivo
  const toggleActive = async (department: IDepartment) => {
    const ok = await modalConfirm(
      department.active ? `"${department.name}" ya no se podrá elegir para empleados ni puestos nuevos.` : `"${department.name}" se podrá elegir de nuevo.`,
      { title: department.active ? "¿Archivar el departamento?" : "¿Reactivar el departamento?", confirmText: department.active ? "Archivar" : "Reactivar" },
    );
    if (!ok) return;
    const res = await withLoading(updateDepartment(department.id, { active: !department.active }), "Guardando...");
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
            Nuevo departamento
          </button>
        </div>
      )}

      {!departments.success ? (
        <StateMessage variant="error" message={departments.message} />
      ) : !list.length ? (
        <StateMessage message="Todavía no hay departamentos." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                {show("leaderEmployeeId") && <th>Líder</th>}
                {show("managerEmployeeId") && <th>Gerente</th>}
                {show("subManagerEmployeeId") && <th>Subgerente</th>}
                <th className="text-right">Empleados</th>
                <th>Estado</th>
                {canUpdate && <th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              {list.map((department) => (
                <tr key={department.id} className="hover:bg-base-200">
                  <td className="font-medium">
                    {department.name}
                    {department.description && <p className="text-base-content/60 text-xs font-normal">{department.description}</p>}
                  </td>
                  {show("leaderEmployeeId") && <td>{employeeText(department.leader)}</td>}
                  {show("managerEmployeeId") && <td>{employeeText(department.manager)}</td>}
                  {show("subManagerEmployeeId") && <td>{employeeText(department.subManager)}</td>}
                  <td className="text-right tabular-nums">{department.employees}</td>
                  <td>
                    {canArchive ? (
                      <input
                        type="checkbox"
                        className="toggle toggle-sm toggle-success"
                        checked={department.active}
                        aria-label={`${department.name} activo`}
                        onChange={() => toggleActive(department)}
                      />
                    ) : (
                      <StatusBadge active={department.active} />
                    )}
                  </td>
                  {canUpdate && (
                    <td>
                      <button type="button" aria-label={`Editar ${department.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog(department)}>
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

      {dialog !== undefined && <DepartmentDialog department={dialog} fieldAccess={fieldAccess} onClose={() => setDialog(undefined)} />}
    </section>
  );
}
