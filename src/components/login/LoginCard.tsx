"use client";

import { Suspense, useState } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { ITenantLoginUser } from "@/lib/tenantAuth/interface";
import LoginForm, { type LoginAction, type TenantLoginAction } from "./LoginForm";
import TemporaryPasswordCard from "./TemporaryPasswordCard";

// Tarjeta del login. En empresa, si el usuario trae contraseña temporal, cambia al aviso para cambiarla
export default function LoginCard({
  subtitle,
  loginAction,
  tenantLoginAction,
}: {
  subtitle?: string;
  loginAction?: LoginAction;
  tenantLoginAction?: TenantLoginAction;
}) {
  const [temporaryUser, setTemporaryUser] = useState<ITenantLoginUser | null>(null);

  if (temporaryUser) return <TemporaryPasswordCard user={temporaryUser} />;

  return (
    <>
      <ConditionalRender cond={!!subtitle}>
        <p className="-mt-8 px-3 text-center text-lg text-white">{subtitle}</p>
      </ConditionalRender>
      {/* Tarjeta siempre blanca: con el tema claro fijo, sus campos y textos se leen aunque el navegador guarde el oscuro */}
      <div data-theme="corporate" className="mx-auto w-full max-w-sm bg-white p-4 rounded-lg mt-9 shadow-md">
        <div className="p-4 border border-slate-200 rounded-md">
          {/* LoginForm lee searchParams para el aviso de sesión expirada */}
          <Suspense>
            <LoginForm loginAction={loginAction} tenantLoginAction={tenantLoginAction} onTemporaryPassword={setTemporaryUser} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
