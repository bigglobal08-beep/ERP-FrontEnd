// Tema claro u oscuro. Módulo normal: lo usan el layout raíz (servidor), el botón (cliente) y la server action

/** Preferencia guardada en la cuenta (theme en /me). null = nunca la ha elegido: claro. */
export type ThemePreference = "light" | "dark";

export const THEME_PREFERENCES: ThemePreference[] = ["light", "dark"];

/** Tema de daisyUI de cada preferencia (globals.css). */
export const DAISY_THEMES: Record<ThemePreference, string> = { light: "corporate", dark: "dracula" };

/** Copia en el navegador: el script del layout la aplica antes de pintar, sin parpadeo al recargar. */
export const THEME_STORAGE_KEY = "erp-theme";

export const isThemePreference = (value: unknown): value is ThemePreference =>
  THEME_PREFERENCES.includes(value as ThemePreference);

// Corre en <head> antes de pintar. Solo cambia algo si la copia local dice oscuro (el HTML ya trae el claro)
export const THEME_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="dark")document.documentElement.setAttribute("data-theme",${JSON.stringify(DAISY_THEMES.dark)})}catch(e){}})()`;

/** Aplica el tema en la página y guarda la copia local. */
export function applyTheme(theme: ThemePreference) {
  document.documentElement.setAttribute("data-theme", DAISY_THEMES[theme]);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Sin localStorage (modo privado estricto): el tema aplica igual, solo no se recuerda en este navegador
  }
}

/** Tema que se ve ahora (lee el atributo de <html>). */
export const currentTheme = (): ThemePreference =>
  document.documentElement.getAttribute("data-theme") === DAISY_THEMES.dark ? "dark" : "light";
