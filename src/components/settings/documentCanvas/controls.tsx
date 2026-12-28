"use client";

import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { CanvasAlign, CanvasColor } from "@/lib/documentCanvas/interface";
import { toMm, toPoints } from "@/lib/documentCanvas/layout";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-base-content/70 text-xs">{label}</span>
      {children}
    </label>
  );
}

/** Número que se aplica al salir del campo o con Enter: a medio escribir no mueve nada. */
export function NumberInput({ value, min, max, step = 0.1, onChange }: { value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const apply = () => {
    if (draft === null) return;
    const number = Number(draft);
    setDraft(null);
    if (draft.trim() && Number.isFinite(number) && number !== value) onChange(Math.min(Math.max(number, min), max));
  };
  return (
    <input
      type="number"
      className="input input-sm w-full"
      min={min}
      max={max}
      step={step}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={apply}
      onKeyDown={(event) => event.key === "Enter" && apply()}
    />
  );
}

/** Medida: se guarda en puntos y se captura en milímetros. */
export const MmInput = ({ label, value, min = 0, max, onChange }: { label: string; value: number; min?: number; max: number; onChange: (points: number) => void }) => (
  <Field label={`${label} (mm)`}>
    <NumberInput value={toMm(value)} min={toMm(min)} max={toMm(max)} onChange={(mm) => onChange(toPoints(mm))} />
  </Field>
);

/** Color de la empresa, uno propio o, si se permite, ninguno. */
export function ColorInput({ label, value, brand, optional = false, onChange }: { label: string; value: CanvasColor | null; brand: string; optional?: boolean; onChange: (value: CanvasColor | null) => void }) {
  const mode = value === null ? "none" : value === "brand" ? "brand" : "custom";
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-base-content/70 text-xs">{label}</span>
      <div className="flex gap-1">
        <select
          aria-label={label}
          className="select select-sm min-w-0 flex-1"
          value={mode}
          onChange={(event) => onChange(event.target.value === "none" ? null : event.target.value === "brand" ? "brand" : "#1F2933")}
        >
          {optional && <option value="none">Ninguno</option>}
          <option value="brand">De la empresa</option>
          <option value="custom">Otro</option>
        </select>
        {mode !== "none" && (
          <input
            type="color"
            aria-label={`${label}: elegir`}
            className="h-8 w-10 shrink-0 cursor-pointer rounded disabled:cursor-default"
            disabled={mode === "brand"}
            value={mode === "brand" ? brand : (value ?? brand)}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </div>
    </div>
  );
}

const ALIGNS = [
  { value: "left", label: "Izquierda", icon: AlignLeft },
  { value: "center", label: "Centro", icon: AlignCenter },
  { value: "right", label: "Derecha", icon: AlignRight },
] as const;
export function AlignInput({ value, onChange }: { value: CanvasAlign; onChange: (value: CanvasAlign) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-base-content/70 text-xs">Alineación</span>
      <div className="join">
        {ALIGNS.map(({ value: option, label, icon: Icon }) => (
          <button key={option} type="button" title={label} aria-label={label} aria-pressed={value === option} className={`btn btn-sm join-item px-2 ${value === option ? "btn-active" : ""}`} onClick={() => onChange(option)}>
            <Icon className="size-4" />
          </button>
        ))}
      </div>
    </div>
  );
}
