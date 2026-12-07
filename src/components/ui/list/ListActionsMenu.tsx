"use client";

import { Settings } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type ListAction = {
  key: string;
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  // En rojo (ej. Eliminar)
  danger?: boolean;
  disabled?: boolean;
  // Texto de ayuda cuando está deshabilitada (ej. "Selecciona registros en la lista")
  hint?: string;
  // Línea separadora antes de esta acción
  separated?: boolean;
};

// Menú de acciones de una lista (icono de engrane): exportar, importar, archivar, eliminar...
// Cada módulo arma sus acciones; las que necesitan registros seleccionados se mandan deshabilitadas sin selección.
export default function ListActionsMenu({ actions, label = "Acciones" }: { actions: ListAction[]; label?: string }) {
  if (!actions.length) return null;
  const run = (action: ListAction) => {
    // Cierra el dropdown (se abre por foco)
    (document.activeElement as HTMLElement | null)?.blur();
    action.onSelect();
  };

  return (
    <div className="dropdown dropdown-end">
      <button type="button" tabIndex={0} className="btn btn-sm btn-ghost btn-square" aria-label={label} title={label}>
        <Settings className="size-4" />
      </button>
      <ul tabIndex={0} className="dropdown-content menu menu-sm bg-base-100 rounded-box border-base-300 z-20 mt-1 w-60 border p-1 shadow">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.key} className={`${action.disabled ? "menu-disabled" : ""} ${action.separated ? "border-base-300 mt-1 border-t pt-1" : ""}`}>
              <button
                type="button"
                disabled={action.disabled}
                title={action.disabled ? action.hint : undefined}
                className={action.danger && !action.disabled ? "text-error" : ""}
                onClick={() => run(action)}
              >
                {Icon && <Icon className="size-4" />}
                {action.label}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
