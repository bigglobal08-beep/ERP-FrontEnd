"use client";

import { Suspense, useState } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { ITenantLoginUser } from "@/lib/tenantAuth/interface";
import LoginForm, { type LoginAction } from "./LoginForm";
import TemporaryPasswordCard from "./TemporaryPasswordCard";

// Tarjeta del login. En empresa, si el usuario trae contraseña temporal, cambia al aviso para cambiarla
export default function LoginCard({
  subtitle,
  loginAction,
}: {
  subtitle?: string;
  loginAction?: LoginAction;
}) {
  const [temporaryUser, setTemporaryUser] = useState<ITenantLoginUser | null>(null);

  if (temporaryUser) return <TemporaryPasswordCard user={temporaryUser} />;

  return (
    <>
      <ConditionalRender cond={!!subtitle}>
        <p className="-mt-8 px-3 text-center text-lg text-white">{subtitle}</p>
      </ConditionalRender>
      <div className="mx-auto w-full max-w-sm bg-white p-4 rounded-lg mt-9 shadow-md">
        <div className="p-4 border border-slate-200 rounded-md">
          {/* LoginForm lee searchParams para el aviso de sesión expirada */}
          <Suspense>
            <LoginForm loginAction={loginAction} onTemporaryPassword={setTemporaryUser} />
          </Suspense>
        </div>
      </div>
    </>
  );
}
