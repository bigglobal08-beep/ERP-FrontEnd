"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  replaceTemporaryPassword,
  tenantLogoutSuspended,
} from "@/app/actions/tenantAuth-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalError } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ITenantLoginUser } from "@/lib/tenantAuth/interface";
import { postponeTemporaryPassword } from "@/lib/tenantAuth/temporaryPassword";
import {
  defaultTemporaryPassword,
  temporaryPasswordSchema,
  type TemporaryPasswordSchemaType,
} from "@/schemas/password.schema";

type Phase = "form" | "saving" | "done";

// Primer inicio de sesión con la contraseña que puso el admin: se ofrece cambiarla antes de entrar
export default function TemporaryPasswordCard({ user }: { user: ITenantLoginUser }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("form");
  const methods = useZodForm(temporaryPasswordSchema, {
    defaultValues: defaultTemporaryPassword,
  });
  const showError = useActionError(methods.setError);

  // /app vuelve a pedir /me: ahí llega el usuario con mustChangePassword actualizado
  const goToApp = () => {
    router.replace("/app");
    router.refresh();
  };

  const onSubmit = async (values: TemporaryPasswordSchemaType) => {
    setPhase("saving");
    const res = await replaceTemporaryPassword(values);

    if (res.success) {
      setPhase("done");
      await new Promise((resolve) => setTimeout(resolve, 1500));
      goToApp();
      return;
    }

    setPhase("form");
    // Ya no era temporal (p. ej. la cambió en otra pestaña): se sigue sin pedir nada más
    if (res.status === 409) {
      toast(res.message);
      goToApp();
      return;
    }
    // Empresa suspendida: se avisa, se borra la cookie y regresa al login
    if (res.status === 403) {
      await modalError(res.message);
      await tenantLogoutSuspended();
      // Carga completa a propósito: pasa por proxy.ts y muestra el login de empresa
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/auth?suspended=1");
      return false;
    }
    if (res.status === 400 && res.fieldErrors?.length) {
      await showError(res);
      return false;
    }
    toast.error(res.message);
    return false;
  };

  const onPostpone = () => {
    postponeTemporaryPassword(user.id);
    goToApp();
  };

  const busy = phase !== "form";

  return (
    <>
      {/* Anchos del Figma: casi todo el ancho en móvil, ~84% en tablet y ~80% en desktop */}
      <div className="mx-auto w-[calc(100%-2rem)] min-[800px]:w-[84%] xl:w-[80%] max-w-5xl bg-white p-4 min-[800px]:p-6 xl:px-10 xl:py-8 rounded-xl min-[800px]:rounded-2xl mt-4 shadow-md">
        <div className="flex flex-col gap-3">
          <span aria-hidden="true" className="text-center text-4xl font-extrabold leading-none text-primary">
            !
          </span>
          <p className="text-sm xl:text-base">
            Hola <strong>{user.name}</strong>, ¿te gustaría cambiar tu{" "}
            <strong>contraseña temporal</strong> por una <strong>nueva</strong> hecha por
            ti? Altamente recomendado para mejorar la seguridad de tu cuenta.
          </p>
          <p className="text-sm xl:text-base">
            Si deseas hacerlo en otro momento, puedes hacerlo desde tu perfil.
          </p>
        </div>

        <div className="mt-4 p-4 border border-slate-200 rounded-md">
          <FormLayout
            methods={methods}
            onSubmit={onSubmit}
            guardUnsaved={false}
            errorMode="inline"
          >
            {/* Un fieldset deshabilitado bloquea todos los campos y el botón mientras se guarda */}
            <fieldset disabled={busy} className="flex flex-col gap-2">
              <FieldText<TemporaryPasswordSchemaType>
                name="newPassword"
                type="password"
                label="Nueva Contraseña:"
                placeholder="Nueva Contraseña"
                autoComplete="new-password"
                className="input-sm"
              />
              <FieldText<TemporaryPasswordSchemaType>
                name="confirmPassword"
                type="password"
                label="Confirma tu Nueva Contraseña:"
                placeholder="Nueva Contraseña"
                autoComplete="new-password"
                className="input-sm mb-3"
              />
              <button type="submit" className="btn btn-neutral btn-sm w-full font-thin text-sm">
                Cambiar Contraseña
              </button>
              <button
                type="button"
                onClick={onPostpone}
                className="link link-primary mt-2 self-start text-sm"
              >
                Quizá en otro momento
              </button>
            </fieldset>
          </FormLayout>
        </div>
      </div>

      <ConditionalRender cond={busy}>
        {/* Aclara y desenfoca el fondo y la tarjeta mientras se guarda */}
        <div className="fixed inset-0 z-40 grid place-items-center bg-white/50 p-4 backdrop-blur-sm">
          <div
            role="status"
            aria-live="polite"
            className="flex min-w-56 flex-col items-center gap-3 rounded-lg bg-white px-8 py-6 text-center shadow-lg"
          >
            {phase === "done" ? (
              <>
                <span className="grid size-12 place-items-center rounded-full border-2 border-success text-success">
                  <Check className="size-7" aria-hidden="true" />
                </span>
                <p className="font-semibold">¡Listo!</p>
              </>
            ) : (
              <>
                <p className="font-semibold">Guardando nueva contraseña</p>
                <span className="loading loading-dots loading-md text-primary" aria-hidden="true" />
              </>
            )}
          </div>
        </div>
      </ConditionalRender>
    </>
  );
}
