"use client";

import { useState, type ReactNode } from "react";
import FormTabs from "@/components/ui/form/FormTabs";
import type { WhatsappModule } from "@/lib/whatsapp/interface";
import WhatsappModuleTab from "./WhatsappModuleTab";

const TABS = [
  { id: "general", label: "General" },
  { id: "whatsapp", label: "WhatsApp" },
];

/** Configuración de un módulo sin pestañas propias: "General" (children, sin cambios) y "WhatsApp" (solo el dueño). */
export default function SettingsWithWhatsapp({
  module,
  initialTab,
  children,
}: {
  module: WhatsappModule;
  initialTab?: string;
  children: ReactNode;
}) {
  const [tab, setTab] = useState(initialTab === "whatsapp" ? "whatsapp" : "general");
  // La pestaña va en la URL sin navegar, igual que en Configuración de empleados
  const changeTab = (id: string) => {
    setTab(id);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    window.history.replaceState(null, "", `?${params.toString()}`);
  };
  return (
    <>
      <FormTabs tabs={TABS} value={tab} onChange={changeTab} />
      {/* General sigue montado: no se pierde lo capturado al cambiar de pestaña */}
      <div role="tabpanel" hidden={tab !== "general"}>
        {children}
      </div>
      {tab === "whatsapp" && (
        <div role="tabpanel">
          <WhatsappModuleTab scope="tenant" module={module} />
        </div>
      )}
    </>
  );
}
