"use client";

import { useState, type ReactNode } from "react";

/** Los PDF del sistema, los diseñados en el lienzo y los documentos propios. Todas quedan montadas: cambiar de pestaña no pierde lo escrito. */
export default function FormatsTabs({ system, canvas, own }: { system: ReactNode; canvas: ReactNode; own: ReactNode }) {
  const [tab, setTab] = useState<"system" | "canvas" | "own">("system");
  const tabs = [
    { id: "system", label: "Cotizaciones, pedidos y órdenes", content: system },
    { id: "canvas", label: "Diseñador", content: canvas },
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
