import GradientBackground, { type GradientVariant } from "@/components/ui/GradientBackground";
import { Montserrat } from "next/font/google";
import LoginCard from "./LoginCard";
import type { LoginAction, TenantLoginAction } from "./LoginForm";

const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  weight: "700",
});

// Mismo diseño para el login del admin y el de cada empresa (la empresa usa el fondo azul; el admin conserva el suyo)
export default function LoginScreen({
  subtitle,
  loginAction,
  tenantLoginAction,
  variant,
}: {
  subtitle?: string;
  loginAction?: LoginAction;
  tenantLoginAction?: TenantLoginAction;
  variant?: GradientVariant;
}) {
  return (
    // El layout raíz no hace scroll: si no cabe, el scroll va aquí
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
      <GradientBackground
        variant={variant}
        className="flex-1 shrink-0 flex flex-col gap-4"
      >
        <h1
          style={montserrat.style}
          className="text-5xl font-extrabold uppercase text-white text-center px-3 my-8"
        >
          Bienvenido
        </h1>
        {/* Cliente: guarda si después del login hay que pedir cambiar la contraseña temporal */}
        <LoginCard subtitle={subtitle} loginAction={loginAction} tenantLoginAction={tenantLoginAction} />
      </GradientBackground>
    </div>
  );
}
