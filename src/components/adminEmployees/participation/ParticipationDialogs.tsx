"use client";

import { TriangleAlert, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { setParticipation } from "@/app/actions/participation-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import TopError from "@/components/ui/form/TopError";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { nextDay, type IParticipationFilter, type SetParticipationInput } from "@/lib/adminEmployees/participation";

/** A quién se le cambia: los marcados (employeeIds) o todos los del filtro actual, incluido el estado. */
export type ParticipationTarget =
  { kind: "ids"; ids: string[] } | { kind: "filter"; filter: IParticipationFilter; count: number };

const pluralEmployees = (count: number) => (count === 1 ? "1 empleado" : `${count} empleados`);
const countOf = (target: ParticipationTarget) => (target.kind === "ids" ? target.ids.length : target.count);
const selectionBody = (target: ParticipationTarget) =>
  target.kind === "ids" ? { employeeIds: target.ids } : { filter: target.filter };


/**
 * Manda el cambio. Éxito: cierra, refresca y avisa con el mensaje del back (dice cuántos ya estaban así).
 * 400 en since va al campo; en employeeIds o filter, arriba del modal. Lo demás (403...), en un modal.
 */
async function send(
  body: SetParticipationInput,
  {
    onClose,
    onDone,
    onFieldError,
    onTopError,
  }: {
    onClose: () => void;
    onDone: () => void;
    onFieldError?: (message: string) => void;
    onTopError: (message: string | null) => void;
  },
): Promise<boolean> {
  onTopError(null);
  const res: ActionResponse<unknown> = await withLoading(
    setParticipation(body),
    body.active ? "Incluyendo empleados..." : "Excluyendo empleados...",
  );
  if (res.success) {
    onClose();
    onDone();
    await modalSuccess(res.message);
    return true;
  }
  if (res.status === 400 && res.fieldErrors?.length) {
    const since = res.fieldErrors.filter((error) => error.field === "since");
    const others = res.fieldErrors.filter((error) => error.field !== "since");
    if (since.length && onFieldError) onFieldError(since[0].message);
    onTopError(others.length ? others.map((error) => error.message).join(" ") : null);
    return false;
  }
  await modalError(res.message);
  return false;
}

const includeSchema = z.object({ since: z.string().nullable() });
type IncludeValues = z.input<typeof includeSchema>;

/** Incluir: fecha "Desde" opcional (sin fecha = hoy), posterior al fin de la última prenómina cerrada. */
export function IncludeParticipationDialog({
  target,
  today,
  lastClosedEnd,
  onClose,
  onDone,
}: {
  target: ParticipationTarget;
  today: string;
  lastClosedEnd: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const min = lastClosedEnd ? nextDay(lastClosedEnd) : undefined;
  // Lo cerrado no cambia: la misma regla que el back, para avisar antes de mandar
  const schema = includeSchema.refine((values) => !values.since || !min || values.since >= min, {
    path: ["since"],
    message: `Debe ser posterior al ${formatShortDate(lastClosedEnd)}, fin de la última prenómina cerrada`,
  });
  const methods = useZodForm(schema, { defaultValues: { since: null } });
  const [topError, setTopError] = useState<string | null>(null);
  const count = countOf(target);

  const onSubmit = async (values: IncludeValues) => {
    const since = values.since || null;
    const message = `${count === 1 ? "1 empleado participará" : `${count} empleados participarán`} en los cálculos desde el ${formatShortDate(since ?? today)}.`;
    if (!(await modalConfirm(`${message} ¿Continuar?`))) return false;
    return send(
      { ...selectionBody(target), active: true, since },
      {
        onClose,
        onDone,
        onTopError: setTopError,
        onFieldError: (error) => methods.setError("since", { type: "server", message: error }),
      },
    );
  };

  return (
    <FormDialog title={`Incluir en los cálculos · ${pluralEmployees(count)}`} onClose={onClose}>
      <TopError message={topError} />
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldDate<IncludeValues>
          name="since"
          label="Desde"
          min={min}
          placeholder={`Hoy (${formatShortDate(today)})`}
          info="Sin fecha cuentan desde hoy. Puede ser pasada, pero posterior al fin de la última prenómina cerrada."
        />
        <div className="mt-2 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm">
            <UserCheck className="size-4" aria-hidden="true" />
            Incluir
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}

/** Excluir: sin fecha, con el aviso de lo que deja de contar. */
export function ExcludeParticipationDialog({
  target,
  onClose,
  onDone,
}: {
  target: ParticipationTarget;
  onClose: () => void;
  onDone: () => void;
}) {
  const [topError, setTopError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const count = countOf(target);

  const exclude = async () => {
    setSending(true);
    await send({ ...selectionBody(target), active: false }, { onClose, onDone, onTopError: setTopError });
    setSending(false);
  };

  return (
    <FormDialog title={`Excluir de los cálculos · ${pluralEmployees(count)}`} onClose={onClose}>
      <TopError message={topError} />
      <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
        <TriangleAlert className="size-4" aria-hidden="true" />
        <span>
          Dejarán de contar en faltas automáticas, prenómina, vales y bonos, incluidos los días del periodo abierto. Pueden seguir
          checando.
        </span>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-warning btn-sm" disabled={sending} onClick={exclude}>
          <UserX className="size-4" aria-hidden="true" />
          Excluir a {pluralEmployees(count)}
        </button>
      </div>
    </FormDialog>
  );
}
