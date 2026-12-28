import type { ReactNode } from "react";
import GradientBackground from "@/components/ui/GradientBackground";

// Mismo marco que el login de empresa (fondo azul y tarjeta blanca) para Olvidé mi contraseña y elegir la nueva
export default function AuthCardScreen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
      <GradientBackground variant="sky" className="flex-1 shrink-0 flex flex-col gap-4">
        <h1 className="text-4xl font-extrabold uppercase text-white text-center px-3 mt-8 mb-2">{title}</h1>
        {subtitle && <p className="px-3 text-center text-lg text-white">{subtitle}</p>}
        {/* Tema claro fijo, igual que LoginCard */}
        <div data-theme="corporate" className="mx-auto w-full max-w-sm bg-white text-slate-800 p-4 rounded-lg mt-4 shadow-md">
          <div className="p-4 border border-slate-200 rounded-md">{children}</div>
        </div>
      </GradientBackground>
    </div>
  );
}
