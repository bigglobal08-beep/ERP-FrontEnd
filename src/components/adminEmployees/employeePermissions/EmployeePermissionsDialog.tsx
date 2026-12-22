"use client";

import { useState } from "react";
import { applyEmployeePermissions } from "@/app/actions/employee-permissions-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { ApplyEmployeePermissionsInput, IEmployeePermissionsFilter } from "@/lib/adminEmployees/employeePermissions";
import type { IPermissionModule, ITenantPermissions, ITenantUser } from "@/lib/tenantUsers/interface";
import RhPermissionsForm from "./RhPermissionsForm";

/** A quién: uno (clic en su fila), los marcados (employeeIds) o todos los del filtro actual. */
export type PermissionsTarget =
  | { kind: "one"; id: string; name: string; permissions: ITenantPermissions }
  | { kind: "ids"; ids: string[] }
  | { kind: "filter"; filter: IEmployeePermissionsFilter; count: number };

export const pluralEmployees = (count: number) => (count === 1 ? "1 empleado" : `${count} empleados`);
const countOf = (target: PermissionsTarget) =>
  target.kind === "one" ? 1 : target.kind === "ids" ? target.ids.length : target.count;
const selectionBody = (target: PermissionsTarget) =>
  target.kind === "filter" ? { filter: target.filter } : { employeeIds: target.kind === "one" ? [target.id] : target.ids };

// Errores de la selección: van arriba de la tabla
const SELECTION_FIELDS = ["employeeIds", "filter"];

/**
 * Manda el cambio. Éxito: avisa con el mensaje del back (incluye los que ya estaban así y los saltados).
 * 400: los de la selección con onSelectionError y los demás con onTopError. 409: avisa y refresca. Lo demás (403), en un modal.
 */
export async function sendPermissions(
  body: ApplyEmployeePermissionsInput,
  {
    onDone,
    onTopError,
    onSelectionError,
    onConflict,
  }: {
    onDone: () => void;
    onTopError: (message: string | null) => void;
    onSelectionError: (message: string) => void;
    onConflict: () => void;
  },
): Promise<boolean> {
  onTopError(null);
  const res = await withLoading(applyEmployeePermissions(body), "Cambiando permisos...");
  if (res.success) {
    onDone();
    await modalSuccess(res.message);
    return true;
  }
  if (res.status === 400 && res.fieldErrors?.length) {
    const selection = res.fieldErrors.filter((error) => SELECTION_FIELDS.includes(error.field));
    const others = res.fieldErrors.filter((error) => !SELECTION_FIELDS.includes(error.field));
    if (selection.length) onSelectionError(selection.map((error) => error.message).join(" "));
    onTopError(others.length ? others.map((error) => error.message).join(" ") : null);
    return false;
  }
  if (res.status === 400) {
    onTopError(res.message);
    return false;
  }
  // Alguien más cambió a alguno en medio: se refresca para ver lo actual
  if (res.status === 409) onConflict();
  await modalError(res.message);
  return false;
}

/** "Aplicar plantilla" a los elegidos (sin modal propio: confirma y manda). */
export async function applyTemplate(
  target: PermissionsTarget,
  handlers: { onDone: () => void; onSelectionError: (message: string) => void; onConflict: () => void },
) {
  const count = countOf(target);
  const ok = await modalConfirm(
    `Los permisos de RH de ${pluralEmployees(count)} quedarán igual que la plantilla base. Sus permisos de otros módulos no cambian.`,
    { title: "¿Aplicar la plantilla?", confirmText: "Aplicar plantilla" },
  );
  if (!ok) return;
  // Sin modal: cualquier 400 (también useTemplate) va arriba de la tabla
  await sendPermissions(
    { ...selectionBody(target), useTemplate: true },
    { ...handlers, onTopError: (message) => message && handlers.onSelectionError(message) },
  );
}

/**
 * Editor en un modal: los permisos de un empleado (clic en su fila) o "Asignar permisos…" a los elegidos (vacío, con
 * "Empezar desde la plantilla"). Guardar reemplaza sus permisos de RH.
 */
export default function EmployeePermissionsDialog({
  target,
  catalog,
  actor,
  template,
  readOnly,
  onClose,
  onDone,
  onSelectionError,
  onConflict,
}: {
  target: PermissionsTarget;
  catalog: IPermissionModule[];
  actor: Pick<ITenantUser, "role" | "permissions">;
  template: ITenantPermissions | null;
  readOnly: boolean;
  onClose: () => void;
  onDone: () => void;
  onSelectionError: (message: string) => void;
  onConflict: () => void;
}) {
  const [topError, setTopError] = useState<string | null>(null);
  const count = countOf(target);
  const one = target.kind === "one";

  const save = async (permissions: ITenantPermissions) => {
    const who = one ? target.name : pluralEmployees(count);
    const ok = await modalConfirm(
      `Los permisos de RH de ${who} se reemplazan por estos. Sus permisos de otros módulos no cambian.`,
      {
        title: "¿Cambiar permisos?",
        confirmText: "Guardar",
      },
    );
    if (!ok) return false;
    return sendPermissions(
      { ...selectionBody(target), permissions },
      {
        onDone: () => {
          onClose();
          onDone();
        },
        onTopError: setTopError,
        // Los de la selección también se ven aquí: la tabla queda detrás del modal
        onSelectionError: (message) => {
          setTopError(message);
          onSelectionError(message);
        },
        onConflict: () => {
          onClose();
          onConflict();
        },
      },
    );
  };

  return (
    <FormDialog
      title={one ? `Permisos de RH · ${target.name}` : `Asignar permisos de RH · ${pluralEmployees(count)}`}
      wide="xl"
      onClose={onClose}
    >
      <RhPermissionsForm
        catalog={catalog}
        actor={actor}
        initial={one ? target.permissions : null}
        template={one ? null : template}
        readOnly={readOnly}
        topError={topError}
        submitLabel="Guardar"
        onSubmit={save}
        actions={
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {readOnly ? "Cerrar" : "Cancelar"}
          </button>
        }
      />
    </FormDialog>
  );
}
