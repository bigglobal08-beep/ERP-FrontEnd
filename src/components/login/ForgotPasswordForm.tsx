"use client";

import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { requestPasswordReset } from "@/app/actions/tenantAuth-actions";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";

const schema = z.object({ email: z.email("Escribe tu correo").trim().toLowerCase() });
type Values = z.infer<typeof schema>;

/** Pide el enlace para elegir una contraseña nueva. La respuesta es la misma exista o no el correo. */
export default function ForgotPasswordForm() {
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState("");
  const methods = useZodForm(schema, { defaultValues: { email: "" } });

  const onSubmit = async (values: Values) => {
    setError("");
    const res = await withLoading(requestPasswordReset(values.email), "Enviando...");
    if (!res.success) {
      setError(res.message);
      return false;
    }
    setSent(res.message);
  };

  if (sent) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <div role="status" className="alert alert-success alert-soft text-sm">
          {sent}
        </div>
        <p className="text-slate-600">Revisa también la carpeta de correo no deseado. El enlace sirve una sola vez.</p>
        <Link href="/auth" className="btn btn-neutral btn-sm">
          Volver a iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} guardUnsaved={false}>
      {error && (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          {error}
        </div>
      )}
      <FormGroup>
        <p className="mb-2 text-sm text-slate-600">
          Escribe el correo con el que entras al sistema y te mandamos un enlace para elegir una contraseña nueva. Si eres empleado sin
          usuario, pide tu NIP a Recursos Humanos.
        </p>
        <FieldText<Values> name="email" type="email" label="Correo" autoComplete="username" className="mb-3" />
        <button className="btn btn-neutral btn-sm mb-4" type="submit">
          Enviar enlace
        </button>
        <Link href="/auth" className="text-xs underline">
          Volver a iniciar sesión
        </Link>
      </FormGroup>
    </FormLayout>
  );
}
