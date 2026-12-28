"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  replaceTemporaryPassword,
  tenantLogout,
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

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(value));

// Inicio de sesión con la contraseña que puso alguien más: se ofrece cambiarla antes de entrar. Se puede posponer
// unas cuantas sesiones (mustChangePasswordNow: ya no) y la temporal vence (temporaryPasswordExpiresAt)
export default function TemporaryPasswordCard({
  user,
}: {
  user: Pick<ITenantLoginUser, "id" | "name" | "mustChangePasswordNow" | "passwordPostponesLeft" | "temporaryPasswordExpiresAt">;
}) {
  const forced = user.mustChangePasswordNow;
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

  // Ya sin poder posponerlo, la tarjeta sale dentro de la app: Salir cierra la sesión
  const onLogout = async () => {
    await tenantLogout();
    // Carga completa a propósito: pasa por proxy.ts y llega al login de empresa
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/auth");
  };

  const busy = phase !== "form";

  return (
    <>
      {/* Anchos del Figma: casi todo el ancho en móvil, ~84% en tablet y ~80% en desktop */}
      {/* Tema claro fijo, igual que LoginCard */}
      <div data-theme="corporate" className="mx-auto w-[calc(100%-2rem)] min-[800px]:w-[84%] xl:w-[80%] max-w-5xl bg-white p-4 min-[800px]:p-6 xl:px-10 xl:py-8 rounded-xl min-[800px]:rounded-2xl mt-4 shadow-md">
        <div className="flex flex-col gap-3">
          <span aria-hidden="true" className="text-center text-4xl font-extrabold leading-none text-primary">
            !
          </span>
          {forced ? (
            <p className="text-sm xl:text-base">
              Hola <strong>{user.name}</strong>, ya pospusiste varias veces el cambio de tu{" "}
              <strong>contraseña temporal</strong>. Para seguir usando el sistema, elige una{" "}
              <strong>nueva</strong> hecha por ti.
            </p>
          ) : (
            <>
              <p className="text-sm xl:text-base">
                Hola <strong>{user.name}</strong>, ¿te gustaría cambiar tu{" "}
                <strong>contraseña temporal</strong> por una <strong>nueva</strong> hecha por
                ti? Altamente recomendado para mejorar la seguridad de tu cuenta.
              </p>
              <p className="text-sm xl:text-base">
                {user.passwordPostponesLeft > 0
                  ? `Puedes dejarlo para después ${user.passwordPostponesLeft === 1 ? "una vez más" : `${user.passwordPostponesLeft} veces más`}; luego será obligatorio.`
                  : "Es la última vez que puedes dejarlo para después: en tu próximo inicio de sesión será obligatorio."}
              </p>
            </>
          )}
          {user.temporaryPasswordExpiresAt && (
            <p className="text-sm text-base-content/70">
              Tu contraseña temporal vence el {formatDate(user.temporaryPasswordExpiresAt)}; después ya no podrás entrar con ella.
            </p>
          )}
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
              {forced ? (
                <button type="button" onClick={onLogout} className="link link-primary mt-2 self-start text-sm">
                  Salir
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPostpone}
                  className="link link-primary mt-2 self-start text-sm"
                >
                  Quizá en otro momento
                </button>
              )}
            </fieldset>
          </FormLayout>
        </div>
      </div>

      <ConditionalRender cond={busy}>
        {/* Aclara y desenfoca el fondo y la tarjeta mientras se guarda */}
        <div className="fixed inset-0 z-40 grid place-items-center bg-white/50 p-4 backdrop-blur-sm">
          <div
            data-theme="corporate"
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
