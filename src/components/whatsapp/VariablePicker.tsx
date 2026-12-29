"use client";

import { useState } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { normalizeText } from "@/components/ui/form/useCombobox";
import type { IWhatsappEvent, IWhatsappVariable } from "@/lib/whatsapp/interface";
import { variablesBySource } from "@/lib/whatsapp/rules";

const withSource = (variable: IWhatsappVariable) => `${variable.name} · ${variable.source}`;

/** Avisos a los que se limitan los datos en pantalla. Si todos tienen los mismos, va una sola línea sin nombres. */
function eventNotes(variables: IWhatsappVariable[], events: IWhatsappEvent[], nameOf: (variable: IWhatsappVariable) => string): string[] {
  const groups = new Map<string, IWhatsappVariable[]>();
  for (const variable of variables) {
    const key = [...(variable.events ?? [])].sort().join("|");
    groups.set(key, [...(groups.get(key) ?? []), variable]);
  }
  return [...groups.values()].flatMap((group) => {
    const only = group[0].events;
    if (!only) return [];
    const labels = events.filter((event) => only.includes(event.event)).map((event) => event.label);
    if (!labels.length) return [];
    const note = `Solo para: ${labels.join(", ")}`;
    return [groups.size === 1 ? note : `${group.map(nameOf).join(", ")}. ${note}`];
  });
}

/** Elegir un dato para la plantilla: primero de dónde sale y después cuál, o buscándolo en todos los orígenes. */
export default function VariablePicker({
  variables,
  events,
  disabled,
  onPick,
}: {
  variables: IWhatsappVariable[];
  /** Avisos del módulo, para los nombres de "Solo para". */
  events: IWhatsappEvent[];
  disabled: boolean;
  onPick: (key: string) => void;
}) {
  const sources = variablesBySource(variables);
  const [source, setSource] = useState(sources[0]?.source ?? "");
  const [search, setSearch] = useState("");

  const query = normalizeText(search);
  const shown = query
    ? variables.filter((variable) => [variable.name, variable.source, variable.label].some((text) => normalizeText(text).includes(query)))
    : (sources.find((item) => item.source === source)?.variables ?? []);
  const nameOf = (variable: IWhatsappVariable) => (query ? withSource(variable) : variable.name);

  return (
    <div className="border-base-300 rounded-box flex min-w-0 flex-col gap-2 border p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1">
          <span className="font-medium">¿De dónde sale el dato?</span>
          <select
            className="select select-sm w-full"
            disabled={disabled}
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              // Con texto en la búsqueda no se vería el origen elegido
              setSearch("");
            }}
          >
            {sources.map((item) => (
              <option key={item.source} value={item.source}>
                {item.source}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="font-medium">Buscar dato</span>
          <input
            type="search"
            className="input input-sm w-full"
            disabled={disabled}
            autoComplete="off"
            placeholder="ej. puesto"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      <div role="group" aria-label={query ? "Datos encontrados" : `Datos de ${source}`} className="flex max-h-40 flex-wrap gap-1 overflow-y-auto">
        {shown.map((variable) => (
          <button
            key={variable.key}
            type="button"
            className="btn btn-xs h-auto min-h-6 max-w-full py-0.5 text-left whitespace-normal"
            disabled={disabled}
            title={`Ejemplo: ${variable.example}`}
            onClick={() => onPick(variable.key)}
          >
            {nameOf(variable)}
          </button>
        ))}
      </div>
      <ConditionalRender cond={!!query && !shown.length}>
        <p role="status" className="text-base-content/60 text-xs">No hay datos con ese nombre.</p>
      </ConditionalRender>
      {eventNotes(shown, events, nameOf).map((note) => (
        <p key={note} className="text-base-content/70 text-xs">{note}</p>
      ))}
      <p className="text-base-content/60 text-xs">El dato real se pone al mandar el mensaje. Si está vacío, sale un guion (-).</p>
    </div>
  );
}
