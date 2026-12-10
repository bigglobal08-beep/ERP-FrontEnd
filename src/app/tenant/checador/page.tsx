import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import CheckerLoader from "@/components/checkerDevice/CheckerLoader";
import LoadingPage from "@/components/ui/LoadingPage";
import StateMessage from "@/components/ui/StateMessage";
import { getHostContext } from "@/lib/hostContext";

export const metadata: Metadata = { title: "Checador" };

async function CheckerView() {
  // La empresa sale del host, como en el login; nunca de un dato del navegador
  const context = await getHostContext();
  if (context.type !== "tenant") notFound();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return <StateMessage variant="error" message="La API no está configurada." />;
  return <CheckerLoader apiUrl={apiUrl} tenant={context.slug} />;
}

// Se sirve en <slug>.<dominio>/checador por el rewrite de proxy.ts. Pública: sin layout del ERP ni sesión de usuario
export default function PageChecker() {
  return (
    <Suspense fallback={<LoadingPage message="Cargando checador..." />}>
      <CheckerView />
    </Suspense>
  );
}
