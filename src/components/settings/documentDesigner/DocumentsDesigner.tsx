"use client";

import { Archive, ArchiveRestore, Copy, FileText, Pencil, Plus, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setDefaultDesignedDocument, updateDesignedDocument } from "@/app/actions/documentDesigner-actions";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import type { ActionResponse } from "@/lib/definitions";
import type { DocumentContent, DocumentSource, IDesignedDocument, IDocumentGroup } from "@/lib/documentDesigner/interface";
import DesignerDialog, { type DocumentDraft } from "./DesignerDialog";

const EMPTY: DocumentContent = {
  name: "",
  header: true,
  footer: "",
  fields: [],
  blocks: [
    { type: "heading", text: "TÍTULO DEL DOCUMENTO", align: "center" },
    { type: "text", text: "Escribe aquí el texto.", align: "justify", size: 10 },
  ],
};
const contentOf = ({ name, header, footer, blocks, fields }: DocumentContent): DocumentContent => ({ name, header, footer, blocks, fields });

/** Documentos propios por ficha: garantías, pagarés, contratos... */
export default function DocumentsDesigner({ groups }: { groups: IDocumentGroup[] }) {
  const router = useRouter();
  const [source, setSource] = useState<DocumentSource | undefined>(groups[0]?.source);
  const [draft, setDraft] = useState<DocumentDraft | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const current = groups.find((group) => group.source === source) ?? groups[0];
  if (!current) return <p className="text-base-content/60 text-sm">Tu empresa todavía no tiene módulos con documentos propios (Clientes, Ventas, Facturación o Compras).</p>;

  const run = async (action: Promise<ActionResponse<unknown>>) => {
    const res = await withLoading(action, "Guardando...");
    if (!res.success) return void modalError(res.message);
    router.refresh();
  };
  const archive = async (item: IDesignedDocument) => {
    if (item.active && !(await modalConfirm(`¿Archivar «${item.name}»? Ya no se podrá generar; puedes reactivarlo después.`))) return;
    await run(updateDesignedDocument(item.id, { active: !item.active }));
  };
  const archived = current.templates.filter((item) => !item.active).length;
  const shown = current.templates.filter((item) => item.active || showArchived);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base-content/70 max-w-3xl text-sm">
        Arma tus documentos por bloques. Se generan con el botón «Generar documento» de la ficha que elijas y toman de ahí los datos. El PDF no se guarda en el sistema: descárgalo
        o imprímelo.
      </p>
      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ul className="menu border-base-300 rounded-box w-full self-start border p-2">
          <li className="menu-title">Se genera desde</li>
          {groups.map((group) => (
            <li key={group.source}>
              <button
                type="button"
                className={group.source === current.source ? "menu-active" : ""}
                aria-current={group.source === current.source || undefined}
                onClick={() => {
                  setSource(group.source);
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
              {current.starters.map((starter) => (
                <button key={starter.name} type="button" className="btn btn-outline btn-sm" onClick={() => setDraft({ id: null, content: contentOf(starter) })}>
                  <FileText className="size-4" aria-hidden="true" /> Ejemplo: {starter.name}
                </button>
              ))}
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setDraft({ id: null, content: EMPTY })}>
                <Plus className="size-4" aria-hidden="true" /> Nuevo documento
              </button>
            </div>
          </div>
          {shown.length === 0 && <p className="text-base-content/60 border-base-300 rounded-box border border-dashed p-6 text-center text-sm">Todavía no hay documentos aquí.</p>}
          {shown.map((item) => (
            <div key={item.id} className={`card card-border bg-base-100 ${item.isDefault ? "border-primary" : ""}`}>
              <div className="card-body gap-2 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold break-words">{item.name}</h3>
                  {item.isDefault && <span className="badge badge-soft badge-success badge-sm">Predeterminado</span>}
                  {!item.active && <span className="text-base-content/60 text-xs">Archivado</span>}
                </div>
                {item.fields.length > 0 && <p className="text-base-content/70">Pide: {item.fields.map((field) => field.label).join(", ")}</p>}
                <div className="flex flex-wrap gap-1">
                  {item.active && (
                    <>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDraft({ id: item.id, content: contentOf(item) })}>
                        <Pencil className="size-3" aria-hidden="true" /> Editar
                      </button>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => run(setDefaultDesignedDocument(current.source, item.isDefault ? null : item.id))}>
                        <Star className="size-3" aria-hidden="true" /> {item.isDefault ? "Quitar predeterminado" : "Usar por defecto"}
                      </button>
                    </>
                  )}
                  <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDraft({ id: null, content: { ...contentOf(item), name: `${item.name} (copia)`.slice(0, 80) } })}>
                    <Copy className="size-3" aria-hidden="true" /> Duplicar
                  </button>
                  {!item.isDefault && (
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => archive(item)}>
                      {item.active ? <Archive className="size-3" aria-hidden="true" /> : <ArchiveRestore className="size-3" aria-hidden="true" />}
                      {item.active ? "Archivar" : "Reactivar"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>
      {draft && <DesignerDialog group={current} draft={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}
