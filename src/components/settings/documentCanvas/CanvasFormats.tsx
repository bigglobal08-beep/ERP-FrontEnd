"use client";

import { Archive, ArchiveRestore, Copy, Info, PencilLine, Pencil, Plus, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { modalConfirm, modalError, modalPrompt, withLoading } from "@/components/ui/modal/modal";
import type { ActionResponse } from "@/lib/definitions";
import type { CanvasDesigner } from "@/lib/documentCanvas/designer";
import { isLabelType, type DesignerType, type ICanvasFormat, type ICanvasGroup } from "@/lib/documentCanvas/interface";
import { PAPERS, paperOf, toMm } from "@/lib/documentCanvas/layout";
import CanvasEditor, { type CanvasDraft } from "./CanvasEditor";
import type { SheetBrand } from "./CanvasSheet";
import { ERP_DESIGNER } from "./erpDesigner";

/** Con qué se compara el diseño de cada documento. */
const systemHint = (type: DesignerType, employee: boolean) =>
  employee
    ? "Con los logos y textos de la pestaña «Logos y textos»."
    : isLabelType(type)
    ? "80 × 50 mm, para empezar. Diseña la tuya con la medida de tu rollo."
    : type === "invoice" || type === "waybill"
      ? "Con el logo y el color de tu empresa."
      : "Se ajusta en la pestaña «Cotizaciones, pedidos y órdenes».";

const paperLabel = ({ type, layout }: ICanvasFormat) => {
  if (isLabelType(type)) return `${toMm(layout.page.width)} × ${toMm(layout.page.height)} mm`;
  const { key, landscape } = paperOf(layout.page);
  const paper = PAPERS.find((item) => item.key === key)?.label ?? `${toMm(layout.page.width)} × ${toMm(layout.page.height)} mm`;
  return landscape && key !== "custom" ? `${paper} horizontal` : paper;
};

/** Formatos diseñados en el lienzo por documento, y cuál sale en los PDF. */
export default function CanvasFormats({
  groups,
  brand,
  designer = ERP_DESIGNER,
  readOnly = false,
  onSaved,
  onEditTexts,
}: {
  groups: ICanvasGroup[];
  brand: SheetBrand;
  designer?: CanvasDesigner;
  readOnly?: boolean;
  /** Después de guardar; sin él, se recarga la página. */
  onSaved?: () => void;
  onEditTexts?: (type: DesignerType) => void;
}) {
  const router = useRouter();
  const [type, setType] = useState(groups[0]?.type);
  const [draft, setDraft] = useState<CanvasDraft | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const current = groups.find((group) => group.type === type) ?? groups[0];
  if (!current) return <p className="text-base-content/60 text-sm">No administras los formatos de ningún documento.</p>;

  const saved = () => (onSaved ? onSaved() : router.refresh());
  const run = async (action: Promise<ActionResponse<unknown>>) => {
    const res = await withLoading(action, "Guardando...");
    if (!res.success) return void modalError(res.message);
    saved();
  };
  const archive = async (item: ICanvasFormat) => {
    if (item.active && !(await modalConfirm(`¿Archivar «${item.name}»? Puedes reactivarlo después.`))) return;
    await run(designer.update(item.id, { active: !item.active }));
  };
  const setDefault = async (item: ICanvasFormat | null) => {
    if (designer.employee) {
      const name = item ? `el formato «${item.name}»` : "el formato del sistema";
      const ok = await modalConfirm("Los documentos que ya quedaron firmados no cambian.", { title: `¿${useText} ${name}?`, confirmText: "Usar" });
      if (!ok) return;
    }
    await run(designer.setDefault(current.type, item?.id ?? null));
  };
  const rename = async (item: ICanvasFormat) => {
    const name = (await modalPrompt("Escribe el nombre nuevo.", { title: "Renombrar formato", label: "Nombre", minLength: 1, maxLength: 80, defaultValue: item.name, confirmText: "Guardar" }))?.trim();
    if (!name || name === item.name) return;
    await run(designer.update(item.id, { name }));
  };
  const usesSystem = !current.canvases.some((item) => item.isDefault);
  const archived = current.canvases.filter((item) => !item.active).length;
  const shown = current.canvases.filter((item) => item.active || showArchived);
  const label = isLabelType(current.type);
  // Un documento de RH que todavía no genera un PDF: el elegido queda listo para cuando lo haga
  const pending = current.issued === false;
  const useText = label ? "Usar al imprimir" : pending ? "Usar como predeterminado" : "Usar en los PDF";
  const badge = <span className="badge badge-soft badge-success badge-sm">{label ? "Se usa al imprimir" : pending ? "Predeterminado" : "Sale en los PDF"}</span>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base-content/70 max-w-3xl text-sm">
        {label
          ? "Diseña la etiqueta con la medida de tu rollo, con código de barras o QR. Se imprimen desde los productos, la recepción de compra y las ubicaciones del almacén."
          : designer.employee
            ? "Diseña la hoja arrastrando cada dato a su lugar. El diseño solo decide dónde va cada cosa: los logos y los textos se cambian en «Logos y textos». Empiezas con una copia del formato del sistema."
            : "Diseña la hoja arrastrando cada dato a su lugar. El que elijas sale en «Ver PDF», en el correo y en WhatsApp. Empiezas con una copia del formato del sistema."}
        {current.requiredElements.length > 0 &&
          (designer.employee ? " Las firmas y los datos obligatorios no se pueden quitar: el diseñador te avisa si falta algo." : " Lo que pide el SAT no se puede quitar: el diseñador te avisa si falta algo.")}
      </p>
      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ul className="menu border-base-300 rounded-box w-full self-start border p-2">
          {groups.map((group) => (
            <li key={group.type}>
              <button
                type="button"
                className={group.type === current.type ? "menu-active" : ""}
                aria-current={group.type === current.type || undefined}
                onClick={() => {
                  setType(group.type);
                  setShowArchived(false);
                }}
              >
                {group.label}
              </button>
            </li>
          ))}
        </ul>
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{current.label}</h2>
            <div className="flex flex-wrap items-center gap-2">
              {archived > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="checkbox checkbox-sm" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
                  Ver archivados ({archived})
                </label>
              )}
              {!readOnly && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft({ id: null, name: "", layout: current.starter })}>
                  <Plus className="size-4" aria-hidden="true" /> {label ? "Diseñar etiqueta" : "Diseñar formato"}
                </button>
              )}
            </div>
          </div>
          {pending && (
            <div role="status" className="alert alert-info alert-soft py-2 text-sm">
              <Info className="size-4 shrink-0" aria-hidden="true" />
              <span>Este documento todavía no se genera en el sistema. Puedes diseñarlo y ver la vista previa.</span>
            </div>
          )}
          <div className={`card card-border bg-base-100 ${usesSystem ? "border-primary" : ""}`}>
            <div className="card-body flex-row flex-wrap items-center gap-2 p-4 text-sm">
              <h3 className="font-semibold">{label ? "Etiqueta del sistema" : "Formato del sistema"}</h3>
              {usesSystem ? (
                badge
              ) : readOnly ? null : (
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDefault(null)}>
                  <Star className="size-3" aria-hidden="true" /> {useText}
                </button>
              )}
              <span className="text-base-content/60">{systemHint(current.type, designer.employee)}</span>
            </div>
          </div>
          {shown.map((item) => (
            <div key={item.id} className={`card card-border bg-base-100 ${item.isDefault ? "border-primary" : ""}`}>
              <div className="card-body gap-2 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold break-words">{item.name}</h3>
                  {item.isDefault && badge}
                  <span className="text-base-content/60 text-xs">{paperLabel(item)}</span>
                  {!item.active && <span className="text-base-content/60 text-xs">Archivado</span>}
                </div>
                {!readOnly && <div className="flex flex-wrap gap-1">
                  {item.active && (
                    <>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDraft({ id: item.id, name: item.name, layout: item.layout })}>
                        <Pencil className="size-3" aria-hidden="true" /> Editar
                      </button>
                      {designer.employee && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => rename(item)}>
                          <PencilLine className="size-3" aria-hidden="true" /> Renombrar
                        </button>
                      )}
                      {!item.isDefault && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDefault(item)}>
                          <Star className="size-3" aria-hidden="true" /> {useText}
                        </button>
                      )}
                    </>
                  )}
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDraft({ id: null, name: `${item.name} (copia)`.slice(0, 80), layout: item.layout })}>
                    <Copy className="size-3" aria-hidden="true" /> Duplicar
                  </button>
                  {!item.isDefault && (
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => archive(item)}>
                      {item.active ? <Archive className="size-3" aria-hidden="true" /> : <ArchiveRestore className="size-3" aria-hidden="true" />}
                      {item.active ? "Archivar" : "Reactivar"}
                    </button>
                  )}
                </div>}
              </div>
            </div>
          ))}
        </section>
      </div>
      {draft && <CanvasEditor group={current} draft={draft} brand={brand} designer={designer} onClose={() => setDraft(null)} onSaved={saved} onEditTexts={onEditTexts && (() => onEditTexts(current.type))} />}
    </div>
  );
}
