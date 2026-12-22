"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { FieldValues, SubmitErrorHandler, UseFormReturn, UseFormSetError } from "react-hook-form";
import { updateEmployeeSettings } from "@/app/actions/employee-settings-actions";
import FormFields from "@/components/ui/form/FormFields";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import type {
  EmployeeSettingsInput,
  EmployeeSettingsSection,
  IEmployeeSettings,
  IPeriodsRescheduled,
} from "@/lib/adminEmployees/interface";

/** Lo que hace la pantalla con la configuración que regresa el back después de guardar. */
export const SettingsSavedContext = createContext<(settings: IEmployeeSettings, periods: IPeriodsRescheduled | null) => void>(
  () => {},
);

export const RESCHEDULE_WARNING =
  "El periodo actual se queda igual. Desde el siguiente se regeneran los periodos con la regla nueva (no se tocan los periodos cerrados). ¿Continuar?";

const periodsText = (periods: IPeriodsRescheduled) =>
  `Se quitaron ${periods.removed} ${periods.removed === 1 ? "periodo" : "periodos"} y se crearon ${periods.created}.`;

/**
 * Guarda una sección completa (PATCH /tenant/admin-employees/settings). Los errores 400 del back vienen como
 * "<sección>.<campo>": se les quita la sección para marcar el campo del formulario de la pestaña; uno de la sección
 * completa queda como error general (root) del formulario.
 */
export function useSaveSection<TFieldValues extends FieldValues>(
  section: EmployeeSettingsSection,
  label: string,
  setError: UseFormSetError<TFieldValues>,
) {
  const onSaved = useContext(SettingsSavedContext);
  const prefix = `${section}.`;
  // Un error de la sección completa (ej. "approvers") va al error general del formulario (root)
  const showError = useActionError(setError, (field) =>
    field === section ? "root" : field.startsWith(prefix) ? field.slice(prefix.length) : field,
  );

  return async (body: EmployeeSettingsInput, options: { warning?: string } = {}) => {
    const confirmed = options.warning
      ? await modalConfirm(options.warning, { title: `¿Guardar ${label}?`, confirmText: "Continuar" })
      : await modalConfirm(`¿Seguro que quieres guardar ${label}?`);
    if (!confirmed) return false;

    const res = await withLoading(updateEmployeeSettings(body), "Guardando configuración...");
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    const periods = (res.dataExtra?.periods as IPeriodsRescheduled | null | undefined) ?? null;
    onSaved(res.data, periods);
    await modalSuccess(periods ? `${res.message}. ${periodsText(periods)}` : res.message);
  };
}

/**
 * Formulario de una pestaña de reglas: con permiso se edita directo y lleva su botón Guardar; sin él
 * (o con la sección en solo lectura) se ve como ficha, sin botones.
 */
export function SectionForm<TFieldValues extends FieldValues, TTransformed>({
  methods,
  editable,
  onSubmit,
  onInvalid,
  children,
}: {
  methods: UseFormReturn<TFieldValues, unknown, TTransformed>;
  editable: boolean;
  onSubmit: (values: TTransformed) => Promise<unknown>;
  // Errores de validación al guardar (ej. para mostrar la parte del formulario donde están)
  onInvalid?: SubmitErrorHandler<TFieldValues>;
  children: ReactNode;
}) {
  return (
    <FormLayout
      methods={methods}
      onSubmit={onSubmit}
      // FormLayout solo lo pasa a handleSubmit; su tipo choca con el onInvalid nativo del <form>
      onInvalid={onInvalid as never}
      readMode={editable ? undefined : true}
      canEdit={editable}
    >
      <FormFields disabled={!editable}>
        <div className="flex flex-col gap-6">{children}</div>
      </FormFields>
      {editable && (
        <div className="mt-4 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm min-w-28" disabled={methods.formState.isSubmitting}>
            Guardar
          </button>
        </div>
      )}
    </FormLayout>
  );
}
