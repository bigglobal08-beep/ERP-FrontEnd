"use client";

import type { ReactNode } from "react";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import { optionalReasonSchema, requiredReasonSchema, type ReasonSchemaType } from "@/schemas/permit.schema";

/**
 * Motivo de una acción (ej. eliminar un permiso). required: obligatorio (vista de RH); si no, opcional (portal).
 * Un 400 en reason se marca en el campo; cualquier otro error cierra y se pasa a onFailure.
 */
export default function ReasonDialog<T>({
  title,
  children,
  required,
  submitLabel,
  submitClass = "btn-error",
  loading,
  onConfirm,
  onSuccess,
  onFailure,
  onClose,
}: {
  title: string;
  children?: ReactNode;
  required: boolean;
  submitLabel: string;
  submitClass?: string;
  loading: string;
  onConfirm: (reason: string) => Promise<ActionResponse<T>>;
  onSuccess: (response: ActionResponse<T>) => void;
  onFailure: (response: ActionResponse<T>) => void | Promise<void>;
  onClose: () => void;
}) {
  const methods = useZodForm(required ? requiredReasonSchema : optionalReasonSchema, { defaultValues: { reason: "" } });

  const onSubmit = async ({ reason }: ReasonSchemaType) => {
    const res = await withLoading(onConfirm(reason), loading);
    if (res.success) {
      onClose();
      onSuccess(res);
      return;
    }
    const fieldError = res.status === 400 ? res.fieldErrors?.find((error) => error.field === "reason") : undefined;
    if (fieldError) {
      methods.setError("reason", { type: "server", message: fieldError.message });
      return false;
    }
    onClose();
    await onFailure(res);
  };

  return (
    <FormDialog title={title} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        {children}
        <FieldTextarea<ReasonSchemaType>
          name="reason"
          label={required ? "Motivo *" : "Motivo"}
          maxLength={250}
          hint={required ? "De 3 a 250 caracteres" : "Opcional. De 3 a 250 caracteres"}
        />
        <button type="submit" className={`btn btn-sm mt-2 ${submitClass}`}>
          {submitLabel}
        </button>
      </FormLayout>
    </FormDialog>
  );
}
