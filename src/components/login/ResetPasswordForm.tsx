"use client";

import Link from "next/link";
import { useState } from "react";
import { resetPasswordWithToken } from "@/app/actions/tenantAuth-actions";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { defaultTemporaryPassword, temporaryPasswordSchema, type TemporaryPasswordSchemaType } from "@/schemas/password.schema";

/**
 * Contraseña nueva con el enlace del correo (token). Mismas reglas que el cambio de contraseña. Al guardarla se
 * cierran todas las sesiones del usuario y entra de nuevo con la nueva.
 */
export default function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");
  const methods = useZodForm(temporaryPasswordSchema, { defaultValues: defaultTemporaryPassword });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: TemporaryPasswordSchemaType) => {
    setError("");
    const res = await withLoading(resetPasswordWithToken({ token, ...values }), "Guardando...");
    if (!res.success) {
      // Contraseña que no cumple: en su campo; enlace vencido u otro error: arriba
      if (res.fieldErrors?.some((item) => item.field === "newPassword" || item.field === "confirmPassword")) await showError(res);
      else setError(res.message);
      return false;
    }
    setDone(res.message);
  };

  if (!token) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <div role="alert" className="alert alert-error alert-soft text-sm">
          El enlace está incompleto. Ábrelo tal como llegó en el correo o pide uno nuevo.
        </div>
        <Link href="/auth/forgot" className="btn btn-neutral btn-sm">
          Pedir un enlace nuevo
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <div role="status" className="alert alert-success alert-soft text-sm">
          {done}
        </div>
        {/* Carga completa: si había una sesión abierta, ya no sirve y el proxy decide a dónde ir */}
        <a href="/auth" className="btn btn-neutral btn-sm">
          Iniciar sesión
        </a>
      </div>
    );
  }

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} guardUnsaved={false}>
      {error && (
        <div role="alert" className="alert alert-error alert-soft flex flex-col items-start gap-1 text-sm">
          <span>{error}</span>
          <Link href="/auth/forgot" className="underline">
            Pedir un enlace nuevo
          </Link>
        </div>
      )}
      <FormGroup>
        <FieldText<TemporaryPasswordSchemaType>
          name="newPassword"
          type="password"
          label="Contraseña nueva"
          autoComplete="new-password"
          hint="Al menos 12 caracteres"
        />
        <FieldText<TemporaryPasswordSchemaType>
          name="confirmPassword"
          type="password"
          label="Confirma la contraseña"
          autoComplete="new-password"
          className="mb-3"
        />
        <p className="mb-3 text-xs text-slate-600">Al guardarla se cierran las sesiones abiertas en otros equipos.</p>
        <button className="btn btn-neutral btn-sm" type="submit">
          Guardar contraseña
        </button>
      </FormGroup>
    </FormLayout>
  );
}
