"use client";

import { useRouter } from "next/navigation";
import { saveEmployeePassword } from "@/app/actions/tenantAuth-actions";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  defaultTemporaryPassword,
  temporaryPasswordSchema,
  type TemporaryPasswordSchemaType,
} from "@/schemas/password.schema";

/**
 * Empleado que entra con su NIP: crea su contraseña (no pide la actual). Misma regla que la de los usuarios
 * (12 a 128 caracteres). Con contraseña ya entra con su número y su contraseña; el NIP sigue sirviendo para checar.
 * onCancel muestra "Ahora no" (la recomendación); sin él es el formulario de Mi perfil.
 */
export default function EmployeePasswordForm({ onCancel, onSaved }: { onCancel?: () => void; onSaved?: () => void }) {
  const router = useRouter();
  const methods = useZodForm(temporaryPasswordSchema, { defaultValues: defaultTemporaryPassword });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: TemporaryPasswordSchemaType) => {
    const res = await withLoading(saveEmployeePassword(values), "Guardando contraseña...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    onSaved?.();
    await modalSuccess(res.message);
    // /me vuelve a llegar ya con contraseña: deja de recomendarla
    router.refresh();
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} errorMode={onCancel ? "inline" : "toast"} guardUnsaved={false}>
      <FormGroup md={onCancel ? 1 : 2}>
        <FieldText<TemporaryPasswordSchemaType>
          name="newPassword"
          type="password"
          label="Nueva contraseña"
          hint="De 12 a 128 caracteres"
          autoComplete="new-password"
        />
        <FieldText<TemporaryPasswordSchemaType>
          name="confirmPassword"
          type="password"
          label="Confirmar contraseña"
          autoComplete="new-password"
        />
      </FormGroup>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        {onCancel && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            Ahora no
          </button>
        )}
        <button type="submit" className="btn btn-neutral btn-sm">
          Crear contraseña
        </button>
      </div>
    </FormLayout>
  );
}
