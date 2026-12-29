"use client";

import { Eye, MessageSquareText, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteWhatsappTemplate, syncWhatsappTemplates, testWhatsappTemplate } from "@/app/actions/whatsapp-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { IWhatsappEvent, IWhatsappKindInfo, IWhatsappTemplate, WhatsappModule, WhatsappScope } from "@/lib/whatsapp/interface";
import { CATEGORY_LABELS, languageLabel, TEMPLATE_STATUS } from "@/lib/whatsapp/rules";
import NewTemplateDialog from "./NewTemplateDialog";
import TemplateBubble from "./TemplateBubble";
import TestMessageDialog from "./TestMessageDialog";

const usedByText = (template: IWhatsappTemplate) => template.usedBy.map((item) => item.label).join(", ");

function ViewDialog({ template, onClose }: { template: IWhatsappTemplate; onClose: () => void }) {
  return (
    <FormDialog title={template.name} onClose={onClose}>
      <TemplateBubble text={template.preview} footer={template.footer} document={template.header === "document"} />
      {template.unsupported && <p className="text-warning mt-3 text-sm">El ERP no la puede mandar: {template.unsupported}</p>}
      {template.rejectedReason && <p className="text-error mt-3 text-sm">Meta la rechazó: {template.rejectedReason}</p>}
    </FormDialog>
  );
}

/** Plantillas del módulo y las creadas directamente en Meta. */
export default function TemplatesSection({
  scope,
  module,
  templates,
  kinds,
  events,
  canEdit,
  onChanged,
  onSent,
}: {
  scope: WhatsappScope;
  module: WhatsappModule;
  templates: IWhatsappTemplate[];
  kinds: IWhatsappKindInfo[];
  events: IWhatsappEvent[];
  canEdit: boolean;
  /** Vuelve a pedir plantillas y avisos. */
  onChanged: () => void;
  onSent: () => void;
}) {
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<IWhatsappTemplate | null>(null);
  const [testing, setTesting] = useState<IWhatsappTemplate | null>(null);

  const sync = async () => {
    const res = await withLoading(syncWhatsappTemplates(scope, module), "Leyendo las plantillas de Meta...");
    if (!res.success) return modalError(res.message);
    onChanged();
    await modalSuccess(res.message);
  };
  const remove = async (template: IWhatsappTemplate) => {
    const question = `¿Borrar la plantilla ${template.name}? Se borra también en Meta y no podrás reusar el nombre durante 30 días.`;
    if (!(await modalConfirm(question, { danger: true, confirmText: "Borrar" }))) return;
    const res = await withLoading(deleteWhatsappTemplate(scope, template.id), "Borrando la plantilla...");
    // Aunque falle (la usa un aviso, ya no existe), la lista pudo cambiar
    onChanged();
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
  };

  return (
    <section className="flex flex-col gap-3">
      {creating && kinds.length > 0 && (
        <NewTemplateDialog scope={scope} kinds={kinds} events={events} onClose={() => setCreating(false)} onCreated={onChanged} />
      )}
      {viewing && <ViewDialog template={viewing} onClose={() => setViewing(null)} />}
      {testing && (
        <TestMessageDialog
          title={`Probar ${testing.name}`}
          help="Se manda con datos de ejemplo. Meta puede cobrar el mensaje."
          send={(to) => testWhatsappTemplate(scope, testing.id, to)}
          onClose={() => setTesting(null)}
          onSent={onSent}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Plantillas</h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="text-base-content/60 text-xs">Meta puede tardar de unos minutos a un día en revisar una plantilla</span>
          <button type="button" className="btn btn-sm" onClick={sync}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Actualizar desde Meta
          </button>
          <ConditionalRender cond={canEdit && kinds.length > 0}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Nueva plantilla
            </button>
          </ConditionalRender>
        </div>
      </div>
      {!templates.length ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <MessageSquareText className="text-base-content/40 size-10" aria-hidden="true" />
          <p className="text-base-content/70 text-sm">No hay plantillas. Crea una o actualiza la lista desde Meta.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Idioma</th>
                <th>Categoría</th>
                <th>Estado</th>
                <th>Usada en</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {templates.map((template) => {
                const status = TEMPLATE_STATUS[template.status];
                const inUse = template.usedBy.length > 0;
                return (
                  <tr key={template.id} className="align-top">
                    <td>
                      <div className="font-mono text-xs">{template.name}</div>
                      {!template.kind && <span className="badge badge-xs badge-ghost whitespace-nowrap">Creada en Meta</span>}
                    </td>
                    <td className="whitespace-nowrap">{languageLabel(template.language)}</td>
                    <td>{CATEGORY_LABELS[template.category] ?? template.category}</td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1">
                        <span className={`badge badge-sm whitespace-nowrap ${status?.badge ?? "badge-ghost"}`}>{status?.label ?? template.status}</span>
                        {template.unsupported && (
                          <span className="tooltip tooltip-left" data-tip={template.unsupported} tabIndex={0}>
                            <span className="badge badge-sm badge-warning whitespace-nowrap">No compatible</span>
                          </span>
                        )}
                      </div>
                      {template.rejectedReason && <div className="text-error mt-1 text-xs">{template.rejectedReason}</div>}
                    </td>
                    <td className="text-xs">{usedByText(template) || "—"}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setViewing(template)}>
                          <Eye className="size-4" aria-hidden="true" />
                          Ver
                        </button>
                        <ConditionalRender cond={canEdit && template.sendable}>
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setTesting(template)}>
                            <Send className="size-4" aria-hidden="true" />
                            Probar
                          </button>
                        </ConditionalRender>
                        <ConditionalRender cond={canEdit}>
                          {/* El title va en el contenedor: un botón deshabilitado no lo muestra */}
                          <span title={inUse ? `La usa: ${usedByText(template)}. Cambia primero la plantilla de esos avisos` : undefined}>
                            <button type="button" className="btn btn-ghost btn-xs text-error" disabled={inUse} onClick={() => remove(template)}>
                              <Trash2 className="size-4" aria-hidden="true" />
                              Borrar
                            </button>
                          </span>
                        </ConditionalRender>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
