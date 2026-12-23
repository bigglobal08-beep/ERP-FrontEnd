"use client";

import { Copy } from "lucide-react";
import { useFormContext, useFormState } from "react-hook-form";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import { useFormEditing } from "@/components/ui/form/formEditing";
import InfoTip from "@/components/ui/form/InfoTip";
import useZodForm from "@/hooks/useZodForm";
import {
  INCIDENCE_TYPE_LABELS,
  INCIDENCE_TYPES,
  type IApprovers,
  type IEmployeeRef,
} from "@/lib/adminEmployees/interface";
import { approversSchema, type SettingsSectionValues } from "@/schemas/employee-settings.schema";
import { searchEmployeeOptions, toEmployeeOption } from "../employeeOptions";
import { SectionForm, useSaveSection } from "./SettingsSection";

type Values = SettingsSectionValues<"approvers">;

// CONSTANCIAS OCULTAS: solo se quita su renglón. Lo guardado se sigue mandando igual, porque el back pide todos los tipos.
// Para regresarlo, usa INCIDENCE_TYPES completo
const VISIBLE_TYPES = INCIDENCE_TYPES.filter((type) => type !== "certificates");

const SINGLE_COLUMNS = [
  { key: "dohEmployeeId", label: "Recursos Humanos", info: "Firma como RH (DOH) las incidencias de este tipo." },
  {
    key: "leadersApproverEmployeeId",
    label: "Aprobador de líderes",
    info: "Autoriza las incidencias de los líderes de departamento, porque un líder no se autoriza a sí mismo.",
  },
  { key: "managementEmployeeId", label: "Dirección", info: "Firma como Dirección (en horas extras solo firma de enterado)." },
] as const;

// "Copiar a todos": los aprobadores del primer renglón pasan a los demás tipos (solo editando)
function CopyToAll() {
  const { editing } = useFormEditing();
  const methods = useFormContext<Values>();
  if (!editing) return null;
  const copy = () => {
    const source = methods.getValues(VISIBLE_TYPES[0]);
    for (const type of VISIBLE_TYPES.slice(1)) {
      methods.setValue(type, { ...source, alternateEmployeeIds: [...source.alternateEmployeeIds] }, { shouldDirty: true });
    }
  };
  return (
    <button type="button" className="btn btn-ghost btn-xs mt-1" onClick={copy}>
      <Copy className="size-3.5" />
      Copiar a todos
    </button>
  );
}

// Error de la sección completa (ej. "Los aprobadores deben ser empleados activos")
function SectionError() {
  const { errors } = useFormState<Values>();
  const message = errors.root?.message;
  return message ? (
    <div role="alert" className="alert alert-error alert-soft text-sm">
      {message}
    </div>
  ) : null;
}

/**
 * Aprobadores por tipo de incidencia (sección approvers de la configuración): se guarda completa con los 6 tipos.
 * Los empleados se buscan entre los activos; known trae los nombres de los ya guardados.
 */
export default function ApproversTab({
  values,
  editable,
  known,
}: {
  values: IApprovers;
  editable: boolean;
  known: IEmployeeRef[];
}) {
  const methods = useZodForm(approversSchema, { defaultValues: values });
  const save = useSaveSection("approvers", "los aprobadores", methods.setError);
  const options: Many2oneOption[] = known.map(toEmployeeOption);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(approvers) => save({ approvers })}>
      <SectionError />
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Tipo</th>
              {SINGLE_COLUMNS.map((column) => (
                <th key={column.key}>
                  <span className="inline-flex items-center gap-1">
                    {column.label}
                    <InfoTip text={column.info} />
                  </span>
                </th>
              ))}
              <th>
                <span className="inline-flex items-center gap-1">
                  Alternos
                  <InfoTip text="Pueden autorizar en lugar del líder cuando no está." position="left" />
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {VISIBLE_TYPES.map((type, index) => (
              <tr key={type} className="align-top">
                <td className="pt-4 font-medium whitespace-nowrap">
                  {INCIDENCE_TYPE_LABELS[type]}
                  {index === 0 && <div><CopyToAll /></div>}
                </td>
                {SINGLE_COLUMNS.map((column) => (
                  <td key={column.key} className="min-w-52">
                    <FieldMany2one<Values>
                      name={`${type}.${column.key}`}
                      options={options}
                      loadOptions={searchEmployeeOptions}
                      allowClear
                      placeholder="Sin asignar"
                    />
                  </td>
                ))}
                <td className="min-w-64">
                  <FieldMany2many<Values>
                    name={`${type}.alternateEmployeeIds`}
                    options={options}
                    loadOptions={searchEmployeeOptions}
                    max={10}
                    placeholder="Agregar..."
                    emptyText="Sin alternos"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionForm>
  );
}
