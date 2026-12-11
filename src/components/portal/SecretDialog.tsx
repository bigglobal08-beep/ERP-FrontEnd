"use client";

import type { ReactNode } from "react";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import { SECRET_INFO } from "@/lib/adminEmployees/permits";
import type { ActionResponse } from "@/lib/definitions";
import { secretSchema, secretWithReasonSchema, type SecretSchemaType } from "@/schemas/permit.schema";

const OWN_FIELDS = ["secret", "reason"];

/**
 * Confirmar con NIP o contraseña (pedir, firmar y rechazar). Con withReason pide además el motivo.
 *  - 400 en secret (o reason): marca el campo y el modal sigue abierto. Un NIP equivocado NO cierra la sesión.
 *  - 429: muestra el mensaje y cierra.
 *  - Cualquier otro error cierra el modal y lo pasa a onFailure (ej. un 400 en otro campo del formulario de origen).
 */
export default function SecretDialog<T>({
  title,
  children,
  submitLabel,
  submitClass = "btn-primary",
  loading,
  withReason = false,
  onConfirm,
  onSuccess,
  onFailure,
  onClose,
}: {
  title: string;
  children?: ReactNode;
  submitLabel: string;
  submitClass?: string;
  loading: string;
  withReason?: boolean;
  onConfirm: (values: SecretSchemaType) => Promise<ActionResponse<T>>;
  onSuccess: (response: ActionResponse<T>) => void;
  onFailure: (response: ActionResponse<T>) => void | Promise<void>;
  onClose: () => void;
}) {
  const methods = useZodForm(withReason ? secretWithReasonSchema : secretSchema, { defaultValues: { secret: "", reason: "" } });

  const onSubmit = async (values: SecretSchemaType) => {
    const res = await withLoading(onConfirm(values), loading);
    if (res.success) {
      onClose();
      onSuccess(res);
      return;
    }
    const own = res.status === 400 ? (res.fieldErrors ?? []).filter((error) => OWN_FIELDS.includes(error.field)) : [];
    if (own.length) {
      for (const { field, message } of own) methods.setError(field as keyof SecretSchemaType, { type: "server", message });
      return false;
    }
    onClose();
    if (res.status === 429) {
      await modalError(res.message);
      return;
    }
    await onFailure(res);
  };

  return (
    <FormDialog title={title} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        {children}
        {withReason && (
          <FieldTextarea<SecretSchemaType> name="reason" label="Motivo *" maxLength={250} hint="De 3 a 250 caracteres" />
        )}
        <FieldText<SecretSchemaType>
          name="secret"
          label="NIP o contraseña *"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          info={SECRET_INFO}
          autoFocus
        />
        <button type="submit" className={`btn btn-sm mt-3 ${submitClass}`}>
          {submitLabel}
        </button>
      </FormLayout>
    </FormDialog>
  );
}
