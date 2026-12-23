"use client";

import { Archive, ArchiveRestore, Copy, Pencil, Plus, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setDefaultEmailTemplate, updateEmailTemplate } from "@/app/actions/emailTemplates-actions";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import type { ActionResponse } from "@/lib/definitions";
import type { EmailTemplateType, IEmailTemplate, IEmailTemplateGroup } from "@/lib/emailTemplates/interface";
import EmailTemplateDialog, { type TemplateDraft } from "./EmailTemplateDialog";

/** Plantillas por tipo de correo: la original (no se edita) y las de la empresa; una es la predeterminada. */
export default function EmailTemplatesSettings({ groups, userEmail }: { groups: IEmailTemplateGroup[]; userEmail: string }) {
  const router = useRouter();
  const [type, setType] = useState<EmailTemplateType | undefined>(groups[0]?.type);
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const current = groups.find((item) => item.type === type) ?? groups[0];

  if (!current)
    return <p className="text-base-content/60 text-sm">Tu empresa todavía no tiene módulos que envíen documentos por correo (Ventas, Compras, Facturación o Carta Porte).</p>;

  const run = async (action: Promise<ActionResponse<unknown>>) => {
    const res = await withLoading(action, "Guardando...");
    if (!res.success) return void modalError(res.message);
    router.refresh();
  };
  const archive = async (item: IEmailTemplate) => {
    if (item.active && !(await modalConfirm(`¿Archivar «${item.name}»? Ya no se podrá elegir al enviar; puedes reactivarla después.`))) return;
    await run(updateEmailTemplate(item.id, { active: !item.active }));
  };
  const copy = (source: { name: string; subject: string; body: string }) =>
    setDraft({ id: null, name: `${source.name} (copia)`.slice(0, 80), subject: source.subject, body: source.body });

  const systemDefault = !current.templates.some((item) => item.isDefault);
  const archived = current.templates.filter((item) => !item.active).length;
  const shown = current.templates.filter((item) => item.active || showArchived);
  const modules = [...new Set(groups.map((item) => item.group))];

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base-content/70 max-w-3xl text-sm">
        Al enviar un documento se propone la plantilla predeterminada; quien envía puede elegir otra y ajustar el asunto y el mensaje. Los envíos automáticos usan la
        predeterminada.
      </p>
      <div className="grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ul className="menu border-base-300 rounded-box w-full self-start border p-2">
          {modules.map((module) => (
            <li key={module}>
              <span className="menu-title">{module}</span>
              <ul>
                {groups
                  .filter((item) => item.group === module)
                  .map((item) => (
                    <li key={item.type}>
                      <button
                        type="button"
                        className={item.type === current.type ? "menu-active" : ""}
                        aria-current={item.type === current.type || undefined}
                        onClick={() => {
                          setType(item.type);
                          setShowArchived(false);
                        }}
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{current.label}</h2>
            <div className="flex flex-wrap items-center gap-3">
              {archived > 0 && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="checkbox checkbox-sm" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />
                  Ver archivadas ({archived})
                </label>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setDraft({ id: null, name: "", subject: current.system.subject, body: current.system.body })}
              >
                <Plus className="size-4" aria-hidden="true" /> Nueva plantilla
              </button>
            </div>
          </div>
          <TemplateCard name={current.system.name} subject={current.system.subject} body={current.system.body} isDefault={systemDefault} note="Del sistema, no se edita">
            {!systemDefault && (
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => run(setDefaultEmailTemplate(current.type, null))}>
                <Star className="size-3" aria-hidden="true" /> Usar por defecto
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => copy(current.system)}>
              <Copy className="size-3" aria-hidden="true" /> Duplicar
            </button>
          </TemplateCard>
          {shown.map((item) => (
            <TemplateCard key={item.id} name={item.name} subject={item.subject} body={item.body} isDefault={item.isDefault} note={item.active ? undefined : "Archivada"}>
              {item.active && !item.isDefault && (
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => run(setDefaultEmailTemplate(current.type, item.id))}>
                  <Star className="size-3" aria-hidden="true" /> Usar por defecto
                </button>
              )}
              {item.active && (
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDraft({ id: item.id, name: item.name, subject: item.subject, body: item.body })}>
                  <Pencil className="size-3" aria-hidden="true" /> Editar
                </button>
              )}
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => copy(item)}>
                <Copy className="size-3" aria-hidden="true" /> Duplicar
              </button>
              {!item.isDefault && (
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => archive(item)}>
                  {item.active ? <Archive className="size-3" aria-hidden="true" /> : <ArchiveRestore className="size-3" aria-hidden="true" />}
                  {item.active ? "Archivar" : "Reactivar"}
                </button>
              )}
            </TemplateCard>
          ))}
        </section>
      </div>
      {draft && <EmailTemplateDialog group={current} draft={draft} userEmail={userEmail} onClose={() => setDraft(null)} />}
    </div>
  );
}

function TemplateCard({
  name,
  subject,
  body,
  isDefault,
  note,
  children,
}: {
  name: string;
  subject: string;
  body: string;
  isDefault: boolean;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`card card-border bg-base-100 ${isDefault ? "border-primary" : ""}`}>
      <div className="card-body gap-2 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold break-words">{name}</h3>
          {isDefault && <span className="badge badge-soft badge-success badge-sm">Predeterminada</span>}
          {note && <span className="text-base-content/60 text-xs">{note}</span>}
        </div>
        <p className="break-words">
          <span className="text-base-content/60">Asunto: </span>
          {subject}
        </p>
        <p className="text-base-content/70 line-clamp-3 break-words whitespace-pre-line">{body}</p>
        <div className="flex flex-wrap gap-1">{children}</div>
      </div>
    </div>
  );
}
