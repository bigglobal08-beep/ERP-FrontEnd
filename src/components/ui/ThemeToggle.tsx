"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import toast from "react-hot-toast";
import { saveThemePreference } from "@/app/actions/theme-actions";
import { applyPalette, applyTheme, currentTheme, DEFAULT_PALETTE, isPaletteKey, type ThemePreference } from "@/lib/theme";

// El tema vive en el atributo data-theme de <html> (lo pone el script del layout antes de pintar)
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/**
 * Cambia entre claro y oscuro y lo guarda en la cuenta. saved: el tema de la cuenta (theme en /me). savedPalette: su
 * plantilla de Apariencia; null = nunca la ha elegido (la de fábrica), sin definir = no aplica (admin, login).
 */
export default function ThemeToggle({ saved, savedPalette }: { saved?: ThemePreference | null; savedPalette?: string | null }) {
  // En el servidor no hay DOM: claro, como el HTML; al hidratar toma el real sin error
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as const);

  // La cuenta manda: si lo eligió en otro equipo o navegador, se aplica aquí y se actualiza la copia local
  useEffect(() => {
    if (saved) applyTheme(saved);
  }, [saved]);

  // También la plantilla: en un equipo compartido no se queda la del usuario anterior
  useEffect(() => {
    if (savedPalette !== undefined) applyPalette(isPaletteKey(savedPalette) ? savedPalette : DEFAULT_PALETTE);
  }, [savedPalette]);

  const toggleTheme = async () => {
    const next: ThemePreference = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    const res = await saveThemePreference(next);
    // El tema ya cambió en esta página; solo se avisa que no se guardó en la cuenta
    if (!res.success) toast.error(res.message);
  };

  const label = theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro";
  return (
    <button type="button" className="btn btn-ghost btn-circle" onClick={toggleTheme} title={label} aria-label={label}>
      {theme === "dark" ? <Sun /> : <Moon />}
    </button>
  );
}
