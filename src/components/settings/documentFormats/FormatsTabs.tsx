"use client";

import { useState, type ReactNode } from "react";

/** Los PDF del sistema y los documentos propios. Las dos quedan montadas: cambiar de pestaña no pierde lo escrito. */
export default function FormatsTabs({ system, own }: { system: ReactNode; own: ReactNode }) {
  const [tab, setTab] = useState<"system" | "own">("system");
  const tabs = [
    { id: "system", label: "Cotizaciones, pedidos y órdenes", content: system },
    { id: "own", label: "Documentos propios", content: own },
  ] as const;
  return (
    <>
      <div role="tablist" className="tabs tabs-border mb-4">
        {tabs.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={`tab ${tab === item.id ? "tab-active" : ""}`} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      {tabs.map((item) => (
        <div key={item.id} hidden={tab !== item.id}>
          {item.content}
        </div>
      ))}
    </>
  );
}
