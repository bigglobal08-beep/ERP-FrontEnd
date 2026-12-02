import { Suspense, type ReactNode } from "react";
import LoadingPage from "@/components/ui/LoadingPage";
import TenantShell from "@/components/ui/navigation/TenantShell";

// Se sirve en <slug>.<dominio>/app por el rewrite de proxy.ts
export default function TenantAppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingPage />}>
      <TenantShell>{children}</TenantShell>
    </Suspense>
  );
}
