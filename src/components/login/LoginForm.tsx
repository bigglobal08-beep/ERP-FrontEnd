"use client";

import useZodForm from "@/hooks/useZodForm";
import FormLayout from "../ui/form/FormLayout";
import {
  defaultLoginSchema,
  loginSchema,
  LoginSchemaType,
  tenantLoginSchema,
} from "@/schemas/login.schema";
import FormGroup from "../ui/form/FormGroup";
import FieldText from "../ui/form/FieldText";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { safeNextPath } from "@/lib/sessionCookie";
import { useState } from "react";
import { login } from "@/app/actions/auth-actions";
import { withLoading } from "../ui/modal/modal";
import ConditionalRender from "../ui/ConditionalRender";
import type { ActionResponse } from "@/lib/definitions";
import type { ITenantLoginResult, ITenantLoginUser } from "@/lib/tenantAuth/interface";
import { resetEmployeePasswordDismissals } from "@/lib/tenantAuth/employeePassword";
import { wasTemporaryPasswordPostponed } from "@/lib/tenantAuth/temporaryPassword";

// Login del admin: correo y contraseña
export type LoginAction = (credentials: {
  email: string;
  password: string;
}) => Promise<ActionResponse<unknown>>;

// Login de empresa: correo o número de empleado. Regresa el perfil y, del usuario, lo que pide el aviso de
// contraseña temporal
export type TenantLoginAction = (credentials: {
  identifier: string;
  password: string;
}) => Promise<ActionResponse<ITenantLoginResult>>;

// Avisos por código fijo: un enlace no puede poner mensajes inventados en el login
const initialMessage = (searchParams: URLSearchParams) => {
  if (searchParams.get("suspended")) {
    return "Tu empresa está suspendida. Contacta a GI Administración.";
  }
  if (searchParams.get("employees")) return "Tu empresa no tiene activo el acceso de empleados.";
  if (searchParams.get("expired")) return "Tu sesión expiró. Inicia sesión de nuevo.";
  return "";
};

// loginAction: admin por defecto. El login de empresa manda tenantLoginAction (correo o número de empleado)
export default function LoginForm({
  loginAction = login,
  tenantLoginAction,
  onTemporaryPassword,
}: {
  loginAction?: LoginAction;
  tenantLoginAction?: TenantLoginAction;
  // Se llama en lugar de entrar a /app cuando el usuario trae contraseña temporal
  onTemporaryPassword?: (user: ITenantLoginUser) => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState(() => initialMessage(searchParams));
  const isTenant = !!tenantLoginAction;
  const methods = useZodForm(isTenant ? tenantLoginSchema : loginSchema, {
    defaultValues: defaultLoginSchema,
  });

  // Si la sesión venció en una pantalla, se regresa a ella (solo rutas de la app)
  const goToApp = () => {
    router.replace(safeNextPath(searchParams.get("next")) ?? "/app");
    router.refresh();
  };

  const onSubmit = async (data: LoginSchemaType) => {
    setError("");
    if (!tenantLoginAction) {
      const res = await withLoading(
        loginAction({ email: data.login, password: data.password }),
        "Iniciando sesión...",
      );
      if (!res.success) {
        setError(res.message);
        return false;
      }
      goToApp();
      return;
    }

    // Los mensajes del back (datos incorrectos, bloqueo por intentos, empresa suspendida...) se muestran tal cual
    const res = await withLoading(
      tenantLoginAction({ identifier: data.login, password: data.password }),
      "Iniciando sesión...",
    );
    if (!res.success) {
      setError(res.message);
      return false;
    }

    // Sesión nueva: la recomendación de crear contraseña del empleado vuelve a salir
    if (res.data?.profile === "employee") {
      resetEmployeePasswordDismissals();
      goToApp();
      return;
    }

    // Si ya eligió "Quizá en otro momento" en esta sesión del navegador, entra directo,
    // salvo que ya no pueda posponerlo
    const user = res.data?.user;
    if (
      onTemporaryPassword &&
      user?.mustChangePassword &&
      (user.mustChangePasswordNow || !wasTemporaryPasswordPostponed(user.id))
    ) {
      onTemporaryPassword(user);
      return;
    }

    goToApp();
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} guardUnsaved={false}>
      <ConditionalRender cond={!!error}>
        <div role="alert" className="alert alert-error alert-soft text-sm">
          {error}
        </div>
      </ConditionalRender>
      <FormGroup>
        {isTenant ? (
          <>
            <FieldText<LoginSchemaType>
              name="login"
              type="text"
              label="Correo o número de empleado"
              autoComplete="username"
              info="Si tienes usuario del sistema, escribe tu correo. Si eres empleado sin usuario, escribe tu número de empleado (el mismo del checador)."
            />
            <FieldText<LoginSchemaType>
              name="password"
              type="password"
              label="Contraseña o NIP"
              autoComplete="current-password"
              className="mb-3"
              info="Empleados: la primera vez entra con el NIP de 6 dígitos que te dio Recursos Humanos. Si ya creaste tu contraseña, usa tu contraseña."
            />
          </>
        ) : (
          <>
            <FieldText<LoginSchemaType>
              name="login"
              type="email"
              label="Correo"
              autoComplete="username"
            />
            <FieldText<LoginSchemaType>
              name="password"
              type="password"
              label="Contraseña"
              autoComplete="current-password"
              className="mb-3"
            />
          </>
        )}
        <button
          className="btn btn-neutral btn-sm mb-5 font-thin text-sm"
          type="submit"
        >
          Iniciar sesión
        </button>

        {/* Empresa: enlace por correo. Admin: aún no tiene (lo restablece otro administrador) */}
        {isTenant && (
          <Link href="/auth/forgot" className="text-xs underline" title="Solo usuarios con correo; los empleados piden su NIP a Recursos Humanos">
            Olvidé mi contraseña
          </Link>
        )}
      </FormGroup>
    </FormLayout>
  );
}
