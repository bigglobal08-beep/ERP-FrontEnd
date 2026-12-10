"use client";

import dynamic from "next/dynamic";
import LoadingPage from "@/components/ui/LoadingPage";

// Solo en el navegador: la tablet lee su token de localStorage y su cola de IndexedDB
const CheckerApp = dynamic(() => import("./CheckerApp"), { ssr: false, loading: () => <LoadingPage message="Cargando checador..." /> });

export default function CheckerLoader({ apiUrl, tenant }: { apiUrl: string; tenant: string }) {
  return <CheckerApp apiUrl={apiUrl} tenant={tenant} />;
}
