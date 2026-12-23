"use client";

import { useState } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormTabs from "@/components/ui/form/FormTabs";
import type { IWhatsappSettings, WhatsappModule } from "@/lib/whatsapp/interface";
import WhatsappAccountForm from "./WhatsappAccountForm";
import WhatsappModuleTab from "./WhatsappModuleTab";

/** WhatsApp de la empresa: la cuenta y, por módulo contratado, sus avisos, plantillas y últimos envíos. */
export default function TenantWhatsappSettings({
  settings,
  tabs,
}: {
  settings: IWhatsappSettings | null;
  /** Módulos contratados que mandan WhatsApp. */
  tabs: { module: WhatsappModule; label: string }[];
}) {
  // La prueba de la cuenta también queda en los últimos envíos de abajo
  const [sentVersion, setSentVersion] = useState(0);
  const [selected, setSelected] = useState(tabs[0]?.module);
  return (
    <>
      <WhatsappAccountForm
        scope="tenant"
        settings={settings}
        canSave
        canTest
        onTestSent={() => setSentVersion((version) => version + 1)}
      />
      {/* Sin cuenta no hay plantillas ni avisos. key: con otro módulo, cuenta de Meta o encendido se vuelven a pedir */}
      {settings && selected && (
        <div className="border-base-300 mt-6 border-t pt-6">
          <ConditionalRender cond={tabs.length > 1}>
            <FormTabs
              tabs={tabs.map((tab) => ({ id: tab.module, label: tab.label }))}
              value={selected}
              onChange={(id) => setSelected(id as WhatsappModule)}
            />
          </ConditionalRender>
          <WhatsappModuleTab
            key={`${selected}-${settings.wabaId}-${settings.enabled}`}
            scope="tenant"
            module={selected}
            sentVersion={sentVersion}
          />
        </div>
      )}
    </>
  );
}
