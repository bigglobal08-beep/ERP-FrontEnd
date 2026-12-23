"use client";

import { Copy, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { modalConfirm } from "@/components/ui/modal/modal";
import { CERTIFICATES_PERMISSION, EMPLOYEE_CONFIG_PERMISSION } from "@/lib/adminEmployees/routes";
import { canOperate, moduleAccess, NO_ACCESS } from "@/lib/tenantAuth/access";
import type { FieldRestriction, IModuleAccess, IPermissionModule, ITenantPermissions, ITenantUser } from "@/lib/tenantUsers/interface";
import { toPermissionValues } from "@/schemas/tenant-user.schema";

type Action = "read" | "create" | "update" | "delete";
type Level = "visible" | FieldRestriction;

const ACTIONS: { key: Action; label: string }[] = [
  { key: "read", label: "Puede leer" },
  { key: "create", label: "Puede crear" },
  { key: "update", label: "Puede editar" },
  { key: "delete", label: "Puede eliminar" },
];
const LEVELS: { key: Level; label: string }[] = [
  { key: "visible", label: "Visible" },
  { key: "readonly", label: "Solo lectura" },
  { key: "hidden", label: "Oculto" },
];
// Del más abierto al más cerrado: nadie deja un campo más abierto de lo que él lo tiene
const RANK: Record<Level, number> = { visible: 2, readonly: 1, hidden: 0 };
// Acciones que se pueden quitar aunque tenga la acción base: se oculta el botón y el back no las deja hacer
const OPERATION_GROUPS: { key: "view" | "flow"; label: string }[] = [
  { key: "view", label: "Acciones de la vista (qué puede crear)" },
  {
    key: "flow",
    label: "Acciones de los documentos (confirmar, aplicar, cancelar…)",
  },
];
// CONSTANCIAS OCULTAS: no se pintan su sección ni su campo en la Configuración de empleados; lo asignado se conserva.
// Para regresarlas, borra estas dos funciones y donde se usan
const isShownSection = (section: IPermissionModule) => section.key !== CERTIFICATES_PERMISSION;
const isShownField = (module: IPermissionModule, field: string) => !(module.key === EMPLOYEE_CONFIG_PERMISSION && field === "certificates");
const levelOf = (access: IModuleAccess, field: string): Level => access.fields[field] ?? "visible";

/**
 * Pestaña Permisos del usuario: por módulo contratado, las acciones (sin leer el módulo ni aparece) y cada campo
 * visible, de solo lectura u oculto. Se pueden copiar de otro usuario. Lo que quien edita no tiene, no lo puede dar
 * (actor; el back también lo valida). Va dentro de FormFields.
 */
export default function TenantUserPermissions({
  catalog,
  sources,
  actor,
}: {
  catalog: IPermissionModule[];
  // Usuarios de los que se pueden copiar
  sources: { id: string; name: string; permissions: ITenantPermissions }[];
  // Quien edita
  actor: Pick<ITenantUser, "role" | "permissions">;
}) {
  const mine = (moduleKey: string) => moduleAccess(actor, moduleKey);
  const { control, setValue } = useFormContext<{
    permissions: ITenantPermissions;
  }>();
  const permissions = (useWatch({ control, name: "permissions" }) ?? {}) as ITenantPermissions;
  const [copyFrom, setCopyFrom] = useState("");

  const change = (moduleKey: string, next: IModuleAccess) =>
    setValue(`permissions.${moduleKey}` as "permissions", next as never, {
      shouldDirty: true,
    });

  const setAction = (module: IPermissionModule, action: Action, value: boolean) => {
    const current = permissions[module.key];
    // Sin leer no se hace nada más en el módulo
    const next: IModuleAccess =
      action === "read" && !value
        ? {
            ...current,
            read: false,
            create: false,
            update: false,
            delete: false,
          }
        : { ...current, [action]: value };
    // Las acciones de flujo que quien edita no tiene quedan quitadas (no las puede dar)
    const own = mine(module.key);
    const operations = { ...(next.operations ?? {}) };
    for (const operation of module.operations ?? []) {
      if (!canOperate(own, operation.key, operation.action)) operations[operation.key] = false;
    }
    change(module.key, { ...next, operations });
  };

  const setOperation = (module: IPermissionModule, key: string, value: boolean) => {
    const current = permissions[module.key];
    const operations = { ...(current.operations ?? {}) };
    if (value) delete operations[key];
    else operations[key] = false;
    change(module.key, { ...current, operations });
  };

  const setLevel = (module: IPermissionModule, field: string, level: Level) => {
    const current = permissions[module.key];
    const fields = { ...current.fields };
    if (level === "visible") delete fields[field];
    else fields[field] = level;
    change(module.key, { ...current, fields });
  };

  const setAllFields = (module: IPermissionModule, level: Level) => {
    const own = mine(module.key);
    const fields: Record<string, FieldRestriction> = {};
    for (const field of module.fields) {
      // Si no puede dejarlo así, queda como él lo tiene
      const allowed = RANK[level] <= RANK[levelOf(own, field.key)] ? level : levelOf(own, field.key);
      if (allowed !== "visible") fields[field.key] = allowed;
    }
    change(module.key, { ...permissions[module.key], fields });
  };

  const copy = async () => {
    const source = sources.find((user) => user.id === copyFrom);
    if (!source) return;
    const ok = await modalConfirm(`Los permisos de este usuario se reemplazan por los de ${source.name}. Se aplican al guardar.`, {
      title: "¿Copiar permisos?",
      confirmText: "Copiar",
    });
    if (!ok) return;
    setValue("permissions", toPermissionValues(catalog, source.permissions), {
      shouldDirty: true,
    });
    setCopyFrom("");
  };

  // Una sección de permisos: el módulo entero, o un submenú dentro de su módulo (nested)
  const renderSection = (module: IPermissionModule, nested: boolean) => {
    const access = permissions[module.key] ?? NO_ACCESS;
    const own = mine(module.key);
    const restricted = module.fields.filter((field) => isShownField(module, field.key) && access.fields[field.key]).length;
    const blockedRequired = module.fields.filter((field) => field.required && access.fields[field.key]);
    // Sin las acciones que la sección no tiene (null en el catálogo), ej. crear o eliminar una configuración
    const actions = ACTIONS.filter((action) => module.actions[action.key] !== null);
    return (
      <section key={module.key} className={nested ? "border-base-300 border-t pt-4 first:border-t-0 first:pt-0" : "border-base-300 rounded-box border p-4"}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {nested ? <h4 className="font-medium">{module.label}</h4> : <h3 className="font-semibold">{module.label}</h3>}
          {!access.read && <span className="badge badge-ghost badge-sm">{nested ? "Sin acceso: no ve el submenú" : "Sin acceso: no ve el módulo"}</span>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {actions.map(({ key, label }) => (
            <label key={key} className="flex items-start gap-2">
              <input
                type="checkbox"
                className="toggle toggle-sm mt-0.5"
                checked={!!access[key]}
                // Lo que no tiene no lo da; sin leer, las demás no aplican
                disabled={(!own[key] && !access[key]) || (key !== "read" && !access.read)}
                onChange={(event) => setAction(module, key, event.target.checked)}
              />
              <span className="text-sm">
                <span className="font-medium">{label}</span>
                <span className="text-base-content/60 block text-xs">{module.actions[key]}</span>
              </span>
            </label>
          ))}
        </div>

        {access.read &&
          OPERATION_GROUPS.map((group) => {
            const operations = (module.operations ?? []).filter((operation) => operation.group === group.key);
            if (!operations.length) return null;
            return (
              <div key={group.key} className="border-base-300 mt-3 border-t pt-3">
                <p className="text-base-content/70 mb-2 text-xs font-medium">{group.label}</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {operations.map((operation) => {
                    const base = !!access[operation.action];
                    const checked = canOperate(access, operation.key, operation.action);
                    return (
                      <label key={operation.key} className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          className="toggle toggle-sm mt-0.5"
                          checked={checked}
                          // Depende de su acción base; lo que quien edita no tiene, no lo da
                          disabled={!base || (!checked && !canOperate(own, operation.key, operation.action))}
                          onChange={(event) => setOperation(module, operation.key, event.target.checked)}
                        />
                        <span className="text-sm">
                          <span className="font-medium">{operation.label}</span>
                          <span className="text-base-content/60 block text-xs">{operation.description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}

        {access.read && access.create && blockedRequired.length > 0 && (
          <div role="alert" className="alert alert-warning alert-soft mt-3 py-2 text-sm">
            <TriangleAlert className="size-4" />
            <span>
              Con {blockedRequired.map((field) => field.label).join(", ")} restringido no podrá crear en {module.label}: son obligatorios.
            </span>
          </div>
        )}

        {access.read && (
          <details className="collapse-arrow border-base-300 rounded-box collapse mt-3 border">
            <summary className="collapse-title min-h-0 py-2 text-sm font-medium">
              Campos {restricted ? `(${restricted} restringidos)` : "(todos visibles)"}
            </summary>
            <div className="collapse-content">
              <div className="mb-2 flex flex-wrap gap-1">
                {LEVELS.map((level) => (
                  <button key={level.key} type="button" className="btn btn-ghost btn-xs" onClick={() => setAllFields(module, level.key)}>
                    Todos {level.label.toLowerCase()}
                  </button>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="table-sm table">
                  <thead>
                    <tr>
                      <th>Campo</th>
                      {LEVELS.map((level) => (
                        <th key={level.key} className="text-center">
                          {level.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {module.fields.filter((field) => isShownField(module, field.key)).map((field) => {
                      const current = levelOf(access, field.key);
                      const ownLevel = levelOf(own, field.key);
                      return (
                        <tr key={field.key}>
                          <td>
                            {field.label}
                            {field.required && <span className="text-base-content/50 ml-1 text-xs">(obligatorio)</span>}
                          </td>
                          {LEVELS.map((level) => (
                            <td key={level.key} className="text-center">
                              <input
                                type="radio"
                                className="radio radio-sm"
                                name={`perm-${module.key}-${field.key}`}
                                aria-label={`${field.label}: ${level.label}`}
                                checked={current === level.key}
                                disabled={RANK[level.key] > RANK[ownLevel] && current !== level.key}
                                onChange={() => setLevel(module, field.key, level.key)}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </details>
        )}
      </section>
    );
  };

  // Secciones agrupadas por módulo contratado (Productos: productos, unidades e impuestos)
  const groups = catalog.filter(isShownSection).reduce<{ key: string; label: string; sections: IPermissionModule[] }[]>((list, section) => {
    const group = list.find((item) => item.key === section.module);
    if (group) group.sections.push(section);
    else
      list.push({
        key: section.module,
        label: section.label,
        sections: [section],
      });
    if (section.key === section.module) list.find((item) => item.key === section.module)!.label = section.label;
    return list;
  }, []);

  if (!catalog.length) {
    return <p className="text-base-content/70 text-sm">Tu empresa no tiene módulos contratados con permisos.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {sources.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="fieldset-legend py-0">Copiar permisos de otro usuario</span>
            <select className="select select-sm w-64" value={copyFrom} onChange={(event) => setCopyFrom(event.target.value)}>
              <option value="">Elige un usuario</option>
              {sources.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-sm" disabled={!copyFrom} onClick={copy}>
            <Copy className="size-4" /> Copiar
          </button>
        </div>
      )}

      {groups.map(({ key, label, sections }) =>
        sections.length === 1 ? (
          renderSection(sections[0], false)
        ) : (
          <section key={key} className="border-base-300 rounded-box border p-4">
            <h3 className="mb-1 font-semibold">{label}</h3>
            <p className="text-base-content/60 mb-4 text-xs">Cada submenú tiene sus propios permisos; sin leerlo, no aparece en el menú.</p>
            <div className="flex flex-col gap-4">{sections.map((section) => renderSection(section, true))}</div>
          </section>
        ),
      )}
    </div>
  );
}
