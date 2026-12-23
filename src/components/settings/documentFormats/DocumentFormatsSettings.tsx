"use client";

import { useState } from "react";
import type { IDocumentFormats } from "@/lib/documentFormats/interface";
import BrandCard from "./BrandCard";
import FormatForm from "./FormatForm";

/** Marca de los PDF y formato de cada documento. Cada guardado regresa todo y reemplaza el estado. */
export default function DocumentFormatsSettings({ initial }: { initial: IDocumentFormats }) {
  const [settings, setSettings] = useState(initial);
  const [selected, setSelected] = useState(initial.formats[0]?.type);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});

  return (
    <div className="flex flex-col gap-6">
      <BrandCard brand={settings.brand} onChanged={setSettings} />
      {settings.formats.length > 0 && (
        <section className="grid gap-4 md:grid-cols-[14rem_minmax(0,1fr)]">
          <ul className="menu bg-base-200 rounded-box w-full gap-1 self-start" aria-label="Documentos">
            {settings.formats.map((format) => (
              <li key={format.type}>
                <button type="button" className={`justify-between ${selected === format.type ? "menu-active" : ""}`} aria-current={selected === format.type} onClick={() => setSelected(format.type)}>
                  {format.label}
                  {dirty[format.type] && <span className="status status-warning shrink-0" title="Cambios sin guardar" />}
                </button>
              </li>
            ))}
          </ul>
          {/* Todos quedan montados: cambiar de documento no pierde lo que no se ha guardado */}
          {settings.formats.map((format) => (
            <div key={format.type} hidden={selected !== format.type} className="min-w-0">
              <FormatForm
                format={format}
                options={settings.options}
                limits={settings.limits}
                onSaved={setSettings}
                onDirty={(value) => setDirty((current) => (!!current[format.type] === value ? current : { ...current, [format.type]: value }))}
              />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
