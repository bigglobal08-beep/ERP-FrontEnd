"use client";

import { Check, ClipboardList, Moon, ReceiptText, ShoppingCart, Store, Sun, Truck } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import toast from "react-hot-toast";
import { savePalettePreference } from "@/app/actions/theme-actions";
import { applyPalette, currentPalette, currentTheme, PALETTES, previewTheme, type PaletteKey, type ThemePreference } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/**
 * Muestra con un tema: barra, menú, título y componentes, como se verá el ERP con esa plantilla. Lleva el nombre de la
 * empresa y la sucursal de la sesión (el ERP es de muchas empresas: nada fijo).
 */
function Preview({ theme, companyName, branchName }: { theme: string; companyName: string; branchName: string | null }) {
  return (
    <div data-theme={theme} className="rounded-box overflow-hidden border border-base-300">
      <div className="app-preview bg-base-100 text-base-content flex flex-col">
        <div className="app-navbar flex items-center justify-between border-b px-3 py-2 text-sm">
          <span className="min-w-0 truncate font-semibold">{companyName}</span>
          {branchName && (
            <span className="flex shrink-0 items-center gap-2 opacity-80">
              <Store className="size-4" /> {branchName}
            </span>
          )}
        </div>
        <div className="flex min-h-0">
          <ul className="app-sidebar menu menu-sm hidden w-40 shrink-0 gap-0.5 border-r p-2 sm:flex">
            <li>
              <details open>
                <summary>
                  <ShoppingCart className="size-4" /> Ventas
                </summary>
                <ul>
                  <li>
                    <a className="menu-active">
                      <ClipboardList className="size-4" /> Órdenes
                    </a>
                  </li>
                  <li>
                    <a>
                      <Truck className="size-4" /> Entregas
                    </a>
                  </li>
                </ul>
              </details>
            </li>
            <li>
              <a>
                <ReceiptText className="size-4" /> Facturación
              </a>
            </li>
          </ul>
          <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="app-title text-2xl">Órdenes de venta</span>
              <button type="button" className="btn btn-primary btn-sm">
                Nuevo
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm">
                Cancelar
              </button>
              <button type="button" className="btn btn-outline btn-primary btn-sm">
                Exportar
              </button>
              <button type="button" className="btn btn-error btn-sm">
                Eliminar
              </button>
            </div>
            <input className="input input-sm w-full" placeholder="Buscar por folio o cliente..." readOnly />
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Cliente</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-mono">OV-00012</td>
                  <td>Aceros del Norte</td>
                  <td>
                    <span className="badge badge-soft badge-success badge-sm">Entregado</span>
                  </td>
                </tr>
                <tr>
                  <td className="font-mono">OV-00013</td>
                  <td>Maquinados León</td>
                  <td>
                    <span className="badge badge-soft badge-warning badge-sm">Por surtir</span>
                  </td>
                </tr>
                <tr>
                  <td className="font-mono">OV-00014</td>
                  <td>Soldaduras GDL</td>
                  <td>
                    <span className="badge badge-soft badge-error badge-sm">Cancelado</span>
                  </td>
                </tr>
              </tbody>
            </table>
            <div role="alert" className="alert alert-info alert-soft text-sm">
              La factura se timbró correctamente.
            </div>
            <div className="card card-border bg-base-100">
              <div className="card-body flex-row items-center gap-3 p-3 text-sm">
                <input type="checkbox" className="toggle toggle-primary toggle-sm" defaultChecked />
                <span>Enviar por correo al timbrar</span>
                <span className="badge badge-ghost badge-sm">Borrador</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Apariencia: plantillas al estilo Bootswatch hechas con temas de daisyUI. Cada usuario elige la suya; se guarda en su
 * cuenta y se aplica al entrar en cualquier equipo (ThemeToggle).
 */
export default function AppearanceSettings({ companyName, branchName = null }: { companyName: string; branchName?: string | null }) {
  const mode = useSyncExternalStore(subscribe, currentTheme, () => "light" as const);
  // La plantilla vive en el navegador (en el servidor no hay ninguna elegida)
  const selected = useSyncExternalStore(subscribe, currentPalette, () => null);
  const [previewMode, setPreviewMode] = useState<ThemePreference | null>(null);
  const shownMode = previewMode ?? mode;
  const choose = async (palette: PaletteKey) => {
    applyPalette(palette);
    const res = await savePalettePreference(palette);
    // La plantilla ya cambió en esta página; solo se avisa si se guardó en la cuenta
    if (res.success) toast.success(res.message);
    else toast.error(res.message);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base-content/70 max-w-2xl text-sm">
          Elige la tuya: se guarda en tu cuenta y no cambia la de los demás. Cada una tiene versión clara y oscura; el botón de sol y luna de la barra cambia entre
          las dos.
        </p>
        <div className="join">
          <button type="button" className={`btn btn-sm join-item ${shownMode === "light" ? "btn-active" : ""}`} onClick={() => setPreviewMode("light")}>
            <Sun className="size-4" /> Claro
          </button>
          <button type="button" className={`btn btn-sm join-item ${shownMode === "dark" ? "btn-active" : ""}`} onClick={() => setPreviewMode("dark")}>
            <Moon className="size-4" /> Oscuro
          </button>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {(Object.keys(PALETTES) as PaletteKey[]).map((key) => {
          const palette = PALETTES[key];
          const active = selected === key;
          return (
            <div key={key} className={`card card-border bg-base-100 ${active ? "border-primary" : ""}`}>
              <div className="card-body gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{palette.label}</h2>
                    <p className="text-base-content/70 text-sm">{palette.description}</p>
                  </div>
                  {active ? (
                    <span className="badge badge-success badge-soft gap-1">
                      <Check className="size-3" /> En uso
                    </span>
                  ) : (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => choose(key)}>
                      Usar
                    </button>
                  )}
                </div>
                <Preview theme={previewTheme(key, shownMode)} companyName={companyName} branchName={branchName} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-base-content/60 text-xs">Ahora se ve en {mode === "dark" ? "oscuro" : "claro"}.</p>
    </div>
  );
}
