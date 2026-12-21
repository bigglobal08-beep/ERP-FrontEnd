import { Suspense } from "react";
import AuthCardScreen from "@/components/login/AuthCardScreen";
import ResetPasswordForm from "@/components/login/ResetPasswordForm";

// <slug>.<dominio>/auth/reset?token=... (enlace del correo): elegir la contraseña nueva
async function ResetPassword({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token } = await searchParams;
  return <ResetPasswordForm token={typeof token === "string" ? token : ""} />;
}

export default function PageResetPassword({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <AuthCardScreen title="Contraseña nueva" subtitle="Elige la contraseña con la que vas a entrar">
      <Suspense fallback={<p className="text-sm">Cargando...</p>}>
        <ResetPassword searchParams={searchParams} />
      </Suspense>
    </AuthCardScreen>
  );
}
