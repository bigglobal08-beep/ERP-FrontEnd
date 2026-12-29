"use client";

import { useState } from "react";
import { saveWhatsappEvent } from "@/app/actions/whatsapp-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { modalConfirm, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import type { IWhatsappEvent, IWhatsappEvents, IWhatsappTemplate, WhatsappEventInput, WhatsappScope } from "@/lib/whatsapp/interface";
import { actionErrorText, missingVariables, needsParams, templatesFor, variablesBySource } from "@/lib/whatsapp/rules";

type Draft = { enabled: boolean; templateId: string | null; params: string[] };
const savedDraft = (event: IWhatsappEvent): Draft => ({ enabled: event.enabled, templateId: event.templateId, params: event.params });

/** Las variables solo se mandan si la plantilla no se creó en el ERP. */
const toInput = (draft: Draft, template: IWhatsappTemplate | undefined): WhatsappEventInput => ({
  enabled: draft.enabled,
  templateId: draft.templateId,
  ...(needsParams(template) && { params: draft.params }),
});

/** Qué plantilla sale en cada aviso. Cada renglón se guarda por separado. */
export default function EventsSection({
  scope,
  data,
  templates,
  canEdit,
  onSaved,
}: {
  scope: WhatsappScope;
  data: IWhatsappEvents;
  templates: IWhatsappTemplate[];
  canEdit: boolean;
  /** Avisos como los regresó el back. */
  onSaved: (events: IWhatsappEvent[]) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const templateOf = (id: string | null) => templates.find((template) => template.id === id);

  const change = (event: IWhatsappEvent, patch: Partial<Draft>) => {
    setDrafts((current) => ({ ...current, [event.event]: { ...(current[event.event] ?? savedDraft(event)), ...patch } }));
    setErrors((current) => ({ ...current, [event.event]: "" }));
  };
  const chooseTemplate = (event: IWhatsappEvent, id: string) => {
    const template = templateOf(id);
    const params = needsParams(template)
      ? Array.from({ length: template!.paramCount }, (_, index) => (id === event.templateId ? (event.params[index] ?? "") : ""))
      : [];
    // Sin plantilla no se puede prender
    change(event, { templateId: id || null, params, ...(!id && { enabled: false }) });
  };

  const missingParams = (draft: Draft) => {
    const template = templateOf(draft.templateId);
    return needsParams(template) && (draft.params.length !== template!.paramCount || draft.params.some((key) => !key));
  };
  const clearDrafts = (saved: IWhatsappEvent[]) =>
    setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !saved.some((event) => event.event === key))));

  const save = async (event: IWhatsappEvent, draft: Draft) => {
    const fail = (message: string) => setErrors((current) => ({ ...current, [event.event]: message }));
    if (missingParams(draft)) return fail("Elige qué dato va en cada variable de la plantilla.");
    if (!(await modalConfirm(`¿Guardar el aviso «${event.label}»?`))) return;
    const res = await withLoading(saveWhatsappEvent(scope, event.event, toInput(draft, templateOf(draft.templateId))), "Guardando el aviso...");
    if (!res.success || !res.data) return fail(actionErrorText(res));
    clearDrafts([res.data]);
    onSaved([res.data]);
    await modalSuccess(res.message);
  };

  const variablesOf = (event: IWhatsappEvent) => data.kinds.find((kind) => kind.kind === event.kind)?.variables ?? [];
  /** Los avisos de incidencias, separados según si tienen todos los datos de la plantilla. */
  const incidenceTargets = (draft: Draft, template: IWhatsappTemplate) => {
    const keys = (template.kind ? template.params : draft.params) ?? [];
    const all = data.events.filter((item) => item.kind === "rhIncidence");
    const fits = (item: IWhatsappEvent) => !missingVariables(item, keys, variablesOf(item)).length;
    return { targets: all.filter(fits), skipped: all.filter((item) => !fits(item)) };
  };

  /** Pone la plantilla en los avisos de incidencias que tienen sus datos; cada uno sigue prendido o apagado como estaba. */
  const applyToAll = async (event: IWhatsappEvent, draft: Draft) => {
    if (missingParams(draft)) {
      return setErrors((current) => ({ ...current, [event.event]: "Elige qué dato va en cada variable de la plantilla." }));
    }
    const template = templateOf(draft.templateId);
    if (!template) return;
    const { targets, skipped } = incidenceTargets(draft, template);
    const omitted = skipped.length
      ? ` Se ${skipped.length === 1 ? "omite 1 que no tiene" : `omiten ${skipped.length} que no tienen`} sus datos: ${skipped.map((item) => item.label).join(", ")}.`
      : "";
    const question = `¿Usar «${template.name}» en ${targets.length} avisos de incidencias?${omitted} Cada aviso sigue encendido o apagado como está en la tabla.`;
    if (!(await modalConfirm(question))) return;

    const saved: IWhatsappEvent[] = [];
    const failed: Record<string, string> = {};
    let stopped = false;
    // Uno por uno: si uno falla, los demás sí se guardan
    for (const [index, item] of targets.entries()) {
      const enabled = (drafts[item.event] ?? savedDraft(item)).enabled;
      const res = await withLoading(
        saveWhatsappEvent(scope, item.event, toInput({ ...draft, enabled }, template)),
        `Guardando avisos (${index + 1} de ${targets.length})...`,
      );
      if (res.success && res.data) saved.push(res.data);
      else failed[item.event] = actionErrorText(res);
      // Sin sesión fallarían todos los que siguen
      if (res.status === 401) {
        stopped = true;
        break;
      }
    }
    clearDrafts(saved);
    setErrors((current) => ({ ...current, ...Object.fromEntries(saved.map((item) => [item.event, ""])), ...failed }));
    if (saved.length) onSaved(saved);
    const names = targets.filter((item) => failed[item.event]).map((item) => `${item.label} (${failed[item.event]})`);
    if (!names.length) return modalSuccess(`Plantilla guardada en ${saved.length} avisos de incidencias.`);
    await modalWarning(
      `Se guardaron ${saved.length} de ${targets.length}. Fallaron: ${names.join("; ")}.${stopped ? " Los siguientes ya no se intentaron." : ""}`,
    );
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Avisos</h2>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Aviso</th>
              <th>Cuándo sale</th>
              <th className="min-w-64">Plantilla</th>
              <th>Encendido</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.events.map((event) => {
              const draft = drafts[event.event] ?? savedDraft(event);
              const template = templateOf(draft.templateId);
              const variables = variablesOf(event);
              const options = templatesFor(event, templates, variables);
              const hiddenByData = templates.some((item) => item.sendable && item.kind === event.kind && !options.includes(item));
              const available = variablesBySource(variables.filter((variable) => !missingVariables(event, [variable.key], variables).length));
              // El enlace solo sale si hay otro aviso donde ponerla
              const canApplyToAll =
                canEdit &&
                event.kind === "rhIncidence" &&
                !!template?.sendable &&
                incidenceTargets(draft, template).targets.some((item) => item.event !== event.event);
              const dirty = JSON.stringify(draft) !== JSON.stringify(savedDraft(event));
              const error = errors[event.event];
              return (
                <tr key={event.event} className="align-top">
                  <td>
                    <div className="font-medium">{event.label}</div>
                    <div className="text-base-content/60 text-xs">{event.description}</div>
                  </td>
                  <td className="whitespace-nowrap">{event.mode === "auto" ? "Automático" : "Con botón"}</td>
                  <td>
                    <div className="flex flex-col gap-2">
                      <select
                        className="select select-sm w-full"
                        aria-label={`Plantilla de ${event.label}`}
                        disabled={!canEdit}
                        value={draft.templateId ?? ""}
                        onChange={(input) => chooseTemplate(event, input.target.value)}
                      >
                        <option value="">Sin plantilla</option>
                        {/* La guardada que ya no se puede mandar (pausada, rechazada) se sigue viendo */}
                        {draft.templateId && !options.some((option) => option.id === draft.templateId) && (
                          <option value={draft.templateId}>{template?.name ?? "Plantilla"} (no disponible)</option>
                        )}
                        {options.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name} · {option.language}
                          </option>
                        ))}
                      </select>
                      <ConditionalRender cond={hiddenByData}>
                        <p className="text-base-content/60 text-xs">Hay plantillas que no aparecen porque usan datos que este aviso no tiene.</p>
                      </ConditionalRender>
                      {needsParams(template) &&
                        Array.from({ length: template!.paramCount }, (_, index) => (
                          <label key={index} className="flex items-center gap-2 text-xs">
                            <span className="w-10 shrink-0 font-mono">{`{{${index + 1}}}`}</span>
                            <select
                              className="select select-xs w-full"
                              disabled={!canEdit}
                              value={draft.params[index] ?? ""}
                              onChange={(input) =>
                                change(event, {
                                  params: Array.from({ length: template!.paramCount }, (_unused, position) =>
                                    position === index ? input.target.value : (draft.params[position] ?? ""),
                                  ),
                                })
                              }
                            >
                              <option value="">Elige el dato</option>
                              {available.map((group) => (
                                <optgroup key={group.source} label={group.source}>
                                  {group.variables.map((variable) => (
                                    <option key={variable.key} value={variable.key}>
                                      {variable.name}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                          </label>
                        ))}
                      <ConditionalRender cond={canApplyToAll}>
                        <button type="button" className="link link-primary self-start text-xs" onClick={() => applyToAll(event, draft)}>
                          Usar esta plantilla en todos los de incidencias
                        </button>
                      </ConditionalRender>
                      <ConditionalRender cond={!!error}>
                        <p role="alert" className="text-error text-xs">{error}</p>
                      </ConditionalRender>
                    </div>
                  </td>
                  <td>
                    <div className="flex flex-col items-start gap-1">
                      <input
                        type="checkbox"
                        className="toggle toggle-sm"
                        aria-label={`Encender ${event.label}`}
                        disabled={!canEdit || (!draft.templateId && !draft.enabled)}
                        checked={draft.enabled}
                        onChange={(input) => change(event, { enabled: input.target.checked })}
                      />
                      <ConditionalRender cond={data.enabled && event.enabled && !event.ready}>
                        <span className="badge badge-sm badge-warning whitespace-nowrap">Revisa la plantilla</span>
                      </ConditionalRender>
                    </div>
                  </td>
                  <td className="text-right">
                    <ConditionalRender cond={canEdit && dirty}>
                      <button type="button" className="btn btn-primary btn-xs" onClick={() => save(event, draft)}>
                        Guardar
                      </button>
                    </ConditionalRender>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
