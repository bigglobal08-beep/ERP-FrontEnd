"use client";

import { Pencil } from "lucide-react";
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
import {
  DEPARTMENT_ROLE_FIELDS,
  departmentLevels,
  roleInText,
  type IDepartment,
  type IEmployeeRef,
  type IHierarchyLevel,
} from "@/lib/adminEmployees/interface";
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

/** Ayuda de cada cargo: de quién va debajo según la jerarquía de la empresa. */
function roleInfo(level: IHierarchyLevel, above: IHierarchyLevel | undefined): string {
  const authorizes = above
    ? `Va debajo del ${roleInText(above)}. También autoriza las incidencias de su departamento. Debe ser otra persona.`
    : "Autoriza las incidencias (permisos, vacaciones, horas extras) de su departamento.";
  return level.role === "leader"
    ? `${authorizes} Las incidencias del propio ${roleInText(level)} las autoriza el aprobador de líderes de la Configuración.`
    : authorizes;
}

function DepartmentDialog({
  department,
  levels: companyLevels,
  fieldAccess,
  onClose,
}: {
  department: IDepartment | null;
  levels: IHierarchyLevel[];
  fieldAccess: FieldAccess;
  onClose: () => void;
}) {
  const router = useRouter();
  // En Dirección, el líder es el Director y va primero
  const levels = departmentLevels(companyLevels, department?.name);
  const schema = departmentSchema(levels);
  const initialValues = toDepartmentValues(department);
  // Nombre oculto por permiso (llega en null): relleno para poder guardar lo demás; no se manda
  if (department && fieldAccess.name === "hidden") initialValues.name = "(oculto)";
  const methods = useZodForm(schema, { defaultValues: initialValues });
  const showError = useActionError(methods.setError);
  // Para mostrar el nombre de quienes ya tienen cargo
  const known = [department?.leader, department?.manager, department?.subManager].filter((ref): ref is IEmployeeRef => !!ref).map(toEmployeeOption);

  const onSubmit = async (values: DepartmentSchemaType) => {
    const input = toDepartmentInput(values);
    // Solo lo que cambió (si lo guardado ya no pasa la validación, va todo lo permitido)
    const saved = schema.safeParse(initialValues);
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
        {levels.map((level, index) => (
          <FieldMany2one<Values>
            key={level.role}
            name={DEPARTMENT_ROLE_FIELDS[level.role]}
            label={level.name}
            options={known}
            loadOptions={searchEmployeeOptions}
            allowClear
            placeholder="Buscar por nombre o número"
            info={roleInfo(level, levels[index - 1])}
          />
        ))}
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

export default function DepartmentsTab({
  departments,
  levels,
  canUpdate,
  fieldAccess,
  creating,
  onCloseCreate,
}: {
  departments: ActionResponse<IDepartment[]>;
  // Jerarquía de la empresa
  levels: IHierarchyLevel[];
  canUpdate: boolean;
  fieldAccess: FieldAccess;
  // El botón de crear está en el encabezado de la pantalla
  creating: boolean;
  onCloseCreate: () => void;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<IDepartment | null>(null);
  const closeDialog = () => {
    setEditing(null);
    onCloseCreate();
  };
  const list = departments.data ?? [];
  const show = (field: string) => fieldAccess[field] !== "hidden";
  // Una columna por cargo en uso, sin los ocultos por permiso
  const columns = departmentLevels(levels).filter((level) => show(DEPARTMENT_ROLE_FIELDS[level.role]));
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
                {columns.map((level) => (
                  <th key={level.role}>{level.name}</th>
                ))}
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
                  {columns.map((level) => (
                    <td key={level.role}>{employeeText(department[level.role])}</td>
                  ))}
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
                      <button type="button" aria-label={`Editar ${department.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setEditing(department)}>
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

      {(creating || editing) && <DepartmentDialog department={editing} levels={levels} fieldAccess={fieldAccess} onClose={closeDialog} />}
    </section>
  );
}
