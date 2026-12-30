"use client";

import { useState } from "react";
import FormTabs from "@/components/ui/form/FormTabs";
import ResetOnLeave from "@/components/ui/form/ResetOnLeave";
import StateMessage from "@/components/ui/StateMessage";
import type { IAiSettings, IAiUsage } from "@/lib/ai/interface";
import AiConnectionForm, { type AiUserOption } from "./AiConnectionForm";
import AiUsagePanel from "./AiUsagePanel";

/** Ajustes › Inteligencia artificial: la conexión (con sus topes) y el consumo. */
export default function AiSettingsScreen({
  settings,
  users,
  usersError,
  usage,
  usageError,
}: {
  settings: IAiSettings | null;
  users: AiUserOption[];
  usersError: string | null;
  usage: IAiUsage | null;
  usageError: string | null;
}) {
  const [tab, setTab] = useState("connection");
  return (
    <>
      <FormTabs
        tabs={[
          { id: "connection", label: "Conexión" },
          { id: "usage", label: "Consumo" },
        ]}
        value={tab}
        onChange={setTab}
      />
      {/* Oculta sin desmontarse: lo capturado no se pierde al ver el consumo */}
      <div hidden={tab !== "connection"}>
        {/* Al salir de la pantalla se vacía: una API key a medio capturar no se queda en memoria */}
        <ResetOnLeave>
          <AiConnectionForm key={settings?.updatedAt ?? "nueva"} settings={settings} users={users} usersError={usersError} />
        </ResetOnLeave>
      </div>
      <div hidden={tab !== "usage"}>
        {/* Se vuelve a montar con el consumo nuevo (la prueba de conexión también cuenta) */}
        {usage ? <AiUsagePanel key={`${usage.month}-${usage.totals.calls}-${usage.companyLimitUsd}`} initial={usage} /> : <StateMessage variant="error" message={usageError ?? "No se pudo leer el consumo."} />}
      </div>
      <p className="border-base-300 text-base-content/70 mt-6 border-t pt-4 text-sm">
        Para que alguien use el chat, dale el permiso <strong>Chat IA</strong> en Usuarios › Permisos. Ahí mismo eliges qué puede consultar su IA.
      </p>
    </>
  );
}
