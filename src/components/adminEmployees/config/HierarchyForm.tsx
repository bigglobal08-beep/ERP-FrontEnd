"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useFieldArray, useWatch } from "react-hook-form";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldText from "@/components/ui/form/FieldText";
import useZodForm from "@/hooks/useZodForm";
import { defaultRoleName, type IEmployeeSettingsSections } from "@/lib/adminEmployees/interface";
import { hierarchySchema, type SettingsSectionValues } from "@/schemas/employee-settings.schema";
import { SectionForm, useSaveSection } from "./SettingsSection";

type Values = SettingsSectionValues<"hierarchy">;

/** Configuración → Jerarquía: orden, nombre y uso de los tres cargos de los departamentos. */
export default function HierarchyForm({ values, editable }: { values: IEmployeeSettingsSections["hierarchy"]; editable: boolean }) {
  const methods = useZodForm(hierarchySchema, { defaultValues: values });
  const save = useSaveSection("hierarchy", "la jerarquía", methods.setError);
  const { fields, move } = useFieldArray<Values, "levels">({ control: methods.control, name: "levels" });
  const levels = useWatch({ control: methods.control, name: "levels" });
  // Un nombre a medio borrar se ve con el original para no dejar un hueco en la vista previa
  const nameOf = (index: number) => levels[index]?.name.trim() || defaultRoleName(fields[index].role);
  const used = fields.flatMap((_, index) => (levels[index]?.enabled ? [nameOf(index)] : []));

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(hierarchy) => save({ hierarchy })}>
      <p className="text-base-content/70 text-sm">
        Cambia el orden del organigrama y los nombres. Quién autoriza las incidencias no cambia: todos los cargos en uso autorizan las de su
        departamento. En Dirección, el director siempre va primero.
      </p>
      <ol className="flex max-w-3xl flex-col gap-2">
        {fields.map((field, index) => (
          <li
            key={field.id}
            className={`border-base-300 rounded-box flex flex-wrap items-center gap-x-4 gap-y-2 border px-3 py-2 ${levels[index]?.enabled ? "" : "bg-base-200"}`}
          >
            <span className="text-base-content/60 w-5 text-center font-semibold tabular-nums">{index + 1}</span>
            <div className={`min-w-48 flex-1 ${levels[index]?.enabled ? "" : "opacity-60"}`}>
              <FieldText<Values>
                name={`levels.${index}.name`}
                label="Nombre *"
                maxLength={30}
                hint={`Cargo original: ${defaultRoleName(field.role)}`}
              />
            </div>
            {/* Ancho fijo: el campo no tiene ancho propio dentro de un flex y se encimaría con las flechas */}
            <div className="w-28 shrink-0">
              <FieldBoolean<Values> name={`levels.${index}.enabled`} label="En uso" variant="toggle" />
            </div>
            {editable && (
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={`Subir ${nameOf(index)}`}
                  className="btn btn-ghost btn-sm btn-square"
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Bajar ${nameOf(index)}`}
                  className="btn btn-ghost btn-sm btn-square"
                  disabled={index === fields.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
      <p className="text-sm" role="status">
        <span className="text-base-content/60">Vista previa: </span>
        {used.length ? <strong>{[...used, "Empleados"].join(" → ")}</strong> : <span className="text-error">Deja al menos un cargo en uso</span>}
      </p>
    </SectionForm>
  );
}
