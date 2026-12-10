"use client";

import { LayoutGrid } from "lucide-react";
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic";

const CLASS = "size-4 shrink-0";
const KNOWN = new Set<string>(iconNames);

const Fallback = () => <LayoutGrid className={CLASS} aria-hidden="true" />;

// El nombre viene de "Clase del ícono" (como en lucide.dev, ej. user-round-star).
// DynamicIcon carga solo ese ícono; si el nombre no existe se usa el de siempre.
export function MenuIcon({ name }: { name?: string | null }) {
  const key = name?.trim().toLowerCase() ?? "";
  if (!KNOWN.has(key)) return <Fallback />;
  return (
    <DynamicIcon name={key as IconName} className={CLASS} aria-hidden="true" fallback={Fallback} />
  );
}
