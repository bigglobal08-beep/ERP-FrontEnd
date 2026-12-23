"use client";

import { useState } from "react";
import type { IWhatsappSettings } from "@/lib/whatsapp/interface";
import WhatsappAccountForm from "./WhatsappAccountForm";
import WhatsappModuleTab from "./WhatsappModuleTab";

/** WhatsApp de GI: la cuenta y, en la misma página, sus plantillas, avisos y últimos envíos. */
export default function AdminWhatsappSettings({
  settings,
  canCreate,
  canUpdate,
}: {
  settings: IWhatsappSettings | null;
  canCreate: boolean;
  canUpdate: boolean;
}) {
  // La prueba de la cuenta también queda en los últimos envíos de abajo
  const [sentVersion, setSentVersion] = useState(0);
  return (
    <>
      <WhatsappAccountForm
        scope="admin"
        settings={settings}
        canSave={settings ? canUpdate : canCreate}
        canTest={canUpdate}
        onTestSent={() => setSentVersion((version) => version + 1)}
      />
      {/* Sin cuenta no hay plantillas ni avisos. key: con otra cuenta de Meta u otro encendido se vuelven a pedir */}
      {settings && (
        <div className="border-base-300 mt-6 border-t pt-6">
          <WhatsappModuleTab
            key={`${settings.wabaId}-${settings.enabled}`}
            scope="admin"
            module="admin"
            canEdit={canUpdate}
            sentVersion={sentVersion}
          />
        </div>
      )}
    </>
  );
}
