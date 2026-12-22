"use client";

import { ClipboardCopy, Save } from "lucide-react";
import type { ReactNode } from "react";
import { z } from "zod";
import FormLayout from "@/components/ui/form/FormLayout";
import TopError from "@/components/ui/form/TopError";
import TenantUserPermissions from "@/components/tenantUsers/TenantUserPermissions";
import useZodForm from "@/hooks/useZodForm";
import { toRhPermissionsInput } from "@/lib/adminEmployees/employeePermissions";
import type { IPermissionModule, ITenantPermissions, ITenantUser } from "@/lib/tenantUsers/interface";
import { toPermissionValues } from "@/schemas/tenant-user.schema";

// El editor de Usuarios valida cada sección al dar clic; aquí solo se guarda lo que armó
const schema = z.object({ permissions: z.custom<ITenantPermissions>() });
type Values = z.input<typeof schema>;


/**
 * Editor de permisos de RH: el mismo de la pestaña Permisos de Usuarios, con el catálogo de RH. No deja prender lo
 * que quien edita no tiene (actor). onSubmit recibe solo las secciones que puede leer; false = no se guardó.
 */
export default function RhPermissionsForm({
  catalog,
  actor,
  initial,
  template,
  readOnly = false,
  guardUnsaved = false,
  topError,
  submitLabel,
  onSubmit,
  actions,
}: {
  catalog: IPermissionModule[];
  actor: Pick<ITenantUser, "role" | "permissions">;
  initial: ITenantPermissions | null;
  // Con plantilla: botón "Empezar desde la plantilla"
  template?: ITenantPermissions | null;
  readOnly?: boolean;
  guardUnsaved?: boolean;
  topError: string | null;
  submitLabel: string;
  onSubmit: (permissions: ITenantPermissions) => Promise<boolean>;
  // Botones antes de Guardar (ej. Cancelar)
  actions?: ReactNode;
}) {
  const methods = useZodForm(schema, { defaultValues: { permissions: toPermissionValues(catalog, initial ?? {}) } });

  const submit = (values: Values) => onSubmit(toRhPermissionsInput(values.permissions, actor));

  return (
    <FormLayout methods={methods} onSubmit={submit} errorMode="inline" guardUnsaved={guardUnsaved}>
      <TopError message={topError} />
      {template && !readOnly && (
        <div className="mb-1">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => methods.setValue("permissions", toPermissionValues(catalog, template), { shouldDirty: true })}
          >
            <ClipboardCopy className="size-4" aria-hidden="true" />
            Empezar desde la plantilla
          </button>
        </div>
      )}
      {/* Solo lectura: el fieldset deshabilita todos los controles del editor sin cambiarlo */}
      <fieldset disabled={readOnly} className="min-w-0">
        <TenantUserPermissions catalog={catalog} sources={[]} actor={actor} />
      </fieldset>
      {(!readOnly || actions) && (
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {actions}
          {!readOnly && (
            <button type="submit" className="btn btn-neutral btn-sm">
              <Save className="size-4" aria-hidden="true" />
              {submitLabel}
            </button>
          )}
        </div>
      )}
    </FormLayout>
  );
}
