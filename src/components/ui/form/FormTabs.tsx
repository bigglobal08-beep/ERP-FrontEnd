"use client";

export type FormTab = { id: string; label: string; hidden?: boolean };

/**
 * Pestañas de un formulario. Van FUERA de <FormFields> para que funcionen en solo lectura; el contenido de cada
 * pestaña se oculta con `hidden` sin desmontarse, así sus campos siguen en la validación.
 */
export default function FormTabs({ tabs, value, onChange }: { tabs: FormTab[]; value: string; onChange: (id: string) => void }) {
  return (
    <div role="tablist" className="tabs tabs-border mb-3 shrink-0 flex-nowrap overflow-x-auto">
      {tabs
        .filter((tab) => !tab.hidden)
        .map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={value === id}
            className={`tab whitespace-nowrap ${value === id ? "tab-active" : ""}`}
            onClick={() => onChange(id)}
          >
            {label}
          </button>
        ))}
    </div>
  );
}
