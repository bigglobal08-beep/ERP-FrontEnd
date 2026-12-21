// Tema claro u oscuro y plantilla de apariencia. Módulo normal: lo usan el layout raíz (servidor), el botón y la
// página de Apariencia (cliente) y la server action

/** Preferencia guardada en la cuenta (theme en /me). null = nunca la ha elegido: claro. */
export type ThemePreference = "light" | "dark";

export const THEME_PREFERENCES: ThemePreference[] = ["light", "dark"];

export const isThemePreference = (value: unknown): value is ThemePreference => THEME_PREFERENCES.includes(value as ThemePreference);

/**
 * Plantillas de apariencia: cada una con su tema de daisyUI claro y oscuro (globals.css). El usuario elige claro u
 * oscuro; la plantilla dice con qué colores. Por ahora (prueba) la plantilla se guarda solo en este navegador.
 */
export const PALETTES = {
  corporate: { label: "Corporativo", description: "La de siempre: azul corporativo, esquinas rectas.", light: "corporate", dark: "dracula" },
  litera: { label: "Litera", description: "Estilo Bootswatch Litera: blanco limpio, azul brillante y botones en píldora.", light: "litera", dark: "litera-dark" },
  versa: { label: "Versa", description: "Estilo Bootswatch Versa: blanco y negro minimalista, acentos de color solo en estados.", light: "versa", dark: "versa-dark" },
  cyborg: { label: "Cyborg", description: "Estilo Bootswatch Cyborg: negro profundo, azul eléctrico y campos blancos (pensado para oscuro).", light: "cyborg-light", dark: "cyborg" },
  arcade: {
    label: "Arcade",
    description: "Estilo AI Retro Lab: noche morada, letra de pixeles y neón rosa, cian y verde con brillo (pensado para oscuro).",
    light: "arcade-light",
    dark: "arcade",
  },
  zephyr: { label: "Zephyr", description: "Estilo Bootswatch Zephyr: Inter, azul intenso y todo flota con sombras suaves sobre fondo gris claro.", light: "zephyr", dark: "zephyr-dark" },
} as const;
export type PaletteKey = keyof typeof PALETTES;
export const DEFAULT_PALETTE: PaletteKey = "corporate";
export const isPaletteKey = (value: unknown): value is PaletteKey => typeof value === "string" && value in PALETTES;

/** Tema de daisyUI de cada preferencia con la plantilla por defecto. */
export const DAISY_THEMES: Record<ThemePreference, string> = { light: PALETTES[DEFAULT_PALETTE].light, dark: PALETTES[DEFAULT_PALETTE].dark };

/** Copias en el navegador: el script del layout las aplica antes de pintar, sin parpadeo al recargar. */
export const THEME_STORAGE_KEY = "erp-theme";
export const PALETTE_STORAGE_KEY = "erp-palette";

const DARK_THEMES: string[] = Object.values(PALETTES).map((palette) => palette.dark);
const themeName = (palette: PaletteKey, mode: ThemePreference) => PALETTES[palette][mode];

// Corre en <head> antes de pintar. Solo cambia algo si la copia local trae oscuro u otra plantilla (el HTML ya trae el claro)
export const THEME_SCRIPT = `(function(){try{var p=${JSON.stringify(Object.fromEntries(Object.entries(PALETTES).map(([key, value]) => [key, { light: value.light, dark: value.dark }])))};var k=localStorage.getItem(${JSON.stringify(PALETTE_STORAGE_KEY)});var m=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="dark"?"dark":"light";var t=(p[k]||p[${JSON.stringify(DEFAULT_PALETTE)}])[m];if(t!==${JSON.stringify(DAISY_THEMES.light)})document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

/** Plantilla elegida en este navegador. */
export function currentPalette(): PaletteKey {
  try {
    const saved = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    return isPaletteKey(saved) ? saved : DEFAULT_PALETTE;
  } catch {
    return DEFAULT_PALETTE;
  }
}

/** Tema que se ve ahora (lee el atributo de <html>). */
export const currentTheme = (): ThemePreference => (DARK_THEMES.includes(document.documentElement.getAttribute("data-theme") ?? "") ? "dark" : "light");

/** Aplica claro u oscuro (con la plantilla actual) y guarda la copia local. */
export function applyTheme(theme: ThemePreference) {
  document.documentElement.setAttribute("data-theme", themeName(currentPalette(), theme));
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Sin localStorage (modo privado estricto): el tema aplica igual, solo no se recuerda en este navegador
  }
}

/** Cambia la plantilla conservando claro u oscuro. */
export function applyPalette(palette: PaletteKey) {
  const mode = currentTheme();
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
  } catch {
    // Igual que applyTheme
  }
  document.documentElement.setAttribute("data-theme", themeName(palette, mode));
}

/** Tema de daisyUI para la vista previa de una plantilla. */
export const previewTheme = (palette: PaletteKey, mode: ThemePreference) => themeName(palette, mode);
