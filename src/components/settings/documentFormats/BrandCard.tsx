"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { fetchDocumentFormats, removeBrandLogo, saveDocumentColor, uploadBrandLogo } from "@/app/actions/documentFormats-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { ActionResponse } from "@/lib/definitions";
import type { IDocumentBrand, IDocumentFormats } from "@/lib/documentFormats/interface";

const LOGO_TYPES = ["image/png", "image/jpeg"];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** Logo y color de todos los PDF, también los fiscales: los cambia solo el dueño. */
export default function BrandCard({ brand, onChanged }: { brand: IDocumentBrand; onChanged: (settings: IDocumentFormats) => void }) {
  const [color, setColor] = useState(brand.color);
  const input = useRef<HTMLInputElement>(null);
  const retried = useRef(false);

  const done = async (res: ActionResponse<IDocumentFormats>) => {
    if (!res.success || !res.data) return void (await modalError(res.message));
    onChanged(res.data);
    await modalSuccess(res.message);
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return void modalError("La imagen debe ser PNG o JPG.");
    if (file.size > MAX_LOGO_BYTES) return void modalError("La imagen pesa más de 2 MB.");
    const formData = new FormData();
    formData.set("image", file);
    retried.current = false;
    await done(await withLoading(uploadBrandLogo(formData), "Subiendo logo..."));
  };

  const onRemove = async () => {
    if (!(await modalConfirm("Los documentos salen con el nombre de la empresa.", { title: "¿Quitar el logo?", danger: true, confirmText: "Quitar" }))) return;
    await done(await withLoading(removeBrandLogo(), "Quitando logo..."));
  };

  // La URL del logo caduca en 1 hora: si falla se vuelve a pedir una vez
  const refreshUrl = async () => {
    if (retried.current) return;
    retried.current = true;
    const res = await fetchDocumentFormats();
    if (res.success && res.data) onChanged(res.data);
  };

  return (
    <section className="card card-border bg-base-100">
      <div className="card-body gap-4 p-4">
        <div>
          <h2 className="font-semibold">Logo y color</h2>
          <p className="text-base-content/70 text-sm">
            Salen en todos los PDF: cotizaciones, pedidos, órdenes de compra, facturas, pagos, estados de cuenta y Carta Porte.
            {!brand.editable && " Los cambia el dueño de la empresa."}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-6">
          <div className="flex flex-col gap-2">
            <div className="border-base-300 flex h-24 w-64 max-w-full items-center justify-center overflow-hidden rounded border border-dashed bg-white p-2">
              {brand.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL firmada de R2 que caduca; next/image no aporta aquí
                <img src={brand.logoUrl} alt="Logo de la empresa" className="size-full object-contain" onError={refreshUrl} />
              ) : (
                <span className="text-xs text-neutral-500">{brand.hasLogo ? "No se pudo mostrar el logo" : "Sin logo"}</span>
              )}
            </div>
            <ConditionalRender cond={brand.editable}>
              <div className="flex flex-wrap gap-2">
                <input ref={input} type="file" accept={LOGO_TYPES.join(",")} className="hidden" onChange={onFile} />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => input.current?.click()}>
                  <ImagePlus className="size-4" aria-hidden="true" />
                  {brand.hasLogo ? "Cambiar logo" : "Subir logo"}
                </button>
                <ConditionalRender cond={brand.hasLogo}>
                  <button type="button" className="btn btn-ghost btn-sm text-error" onClick={onRemove}>
                    <Trash2 className="size-4" aria-hidden="true" />
                    Quitar
                  </button>
                </ConditionalRender>
              </div>
              <span className="text-base-content/60 text-xs">PNG o JPG de hasta 2 MB, de preferencia con fondo blanco o transparente.</span>
            </ConditionalRender>
          </div>
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-3 text-sm">
              <input type="color" className="h-10 w-16 cursor-pointer rounded" value={color} disabled={!brand.editable} onChange={(event) => setColor(event.target.value)} />
              <span>
                Color <span className="font-mono uppercase">{color}</span>
              </span>
            </label>
            <ConditionalRender cond={brand.editable}>
              <button
                type="button"
                className="btn btn-neutral btn-sm"
                disabled={color.toUpperCase() === brand.color.toUpperCase()}
                onClick={async () => done(await withLoading(saveDocumentColor(color), "Guardando color..."))}
              >
                Guardar color
              </button>
            </ConditionalRender>
          </div>
        </div>
      </div>
    </section>
  );
}
