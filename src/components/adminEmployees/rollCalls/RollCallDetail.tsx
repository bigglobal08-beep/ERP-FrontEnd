"use client";

import { ArrowLeft, ChevronDown, Lock, Pencil, Search, UserPlus, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { closeRollCall, findRollCall, markRollCall, updateRollCall } from "@/app/actions/visitors-actions";
import { normalizeText } from "@/components/ui/form/useCombobox";
import { modalError, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import { PendingLink, PendingNavigationRoot } from "@/components/ui/navigation/PendingNavigation";
import StateMessage from "@/components/ui/StateMessage";
import { formatDateTimeIn, formatTimeIn } from "@/lib/adminEmployees/attendance";
import { ROLL_CALLS_PATH, rollCallPdfHref } from "@/lib/adminEmployees/routes";
import {
  groupRollCallPeople,
  rollCallCounts,
  ROLL_CALL_STATUS,
  ROLL_CALL_TYPE_LABELS,
  type IRollCall,
  type IRollCallPerson,
} from "@/lib/adminEmployees/visitors";
import type { ActionResponse } from "@/lib/definitions";
import type { CloseRollCallSchemaType, StartRollCallSchemaType } from "@/schemas/visitor.schema";
import { PdfButton } from "../absenceActs/ActParts";
import { AddPersonDialog, CloseRollCallDialog, RollCallTypeDialog } from "./RollCallDialogs";

// Las marcas se juntan y se mandan en lote cada segundo
const FLUSH_MS = 1_000;
// Otro brigadista puede estar palomeando desde otro equipo
const REFRESH_MS = 10_000;

/** Sin conexión (o el servidor no responde): se reintenta. Los demás errores (400, 404, 500) revierten. */
const isRetryable = (res: ActionResponse<unknown> | null) => !res || [502, 503, 504].includes(res.status);

function PersonRow({
  person,
  readOnly,
  timeZone,
  onToggle,
}: {
  person: IRollCallPerson;
  readOnly: boolean;
  timeZone: string;
  onToggle: () => void;
}) {
  const since = person.since ? `dentro desde ${formatTimeIn(person.since, timeZone)}` : null;
  const details =
    person.kind === "visitor"
      ? [person.company, person.host ? `visita a ${person.host}` : null, since]
      : person.kind === "other"
        ? [person.company]
        : [person.position, since];
  return (
    <li>
      {/* Todo el renglón es tocable: casilla grande para usarse en el punto de reunión */}
      <label
        className={`flex min-h-16 items-center gap-4 px-3 py-2 ${readOnly ? "" : "hover:bg-base-200 cursor-pointer active:bg-base-300"} ${
          person.checked ? "" : "bg-error/5"
        }`}
      >
        <input
          type="checkbox"
          className="checkbox checkbox-success checkbox-xl shrink-0"
          checked={person.checked}
          disabled={readOnly}
          onChange={onToggle}
          aria-label={`${person.checked ? "Quitar marca de" : "Marcar presente a"} ${person.name}`}
        />
        {person.kind === "employee" && (
          <span className="text-base-content/60 w-12 shrink-0 text-right tabular-nums">{person.employeeNumber ?? "—"}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 font-medium break-words">
            {person.name}
            {person.addedLater && <span className="badge badge-soft badge-info badge-sm">Agregado</span>}
          </span>
          <span className="text-base-content/60 block text-sm break-words">{details.filter(Boolean).join(" · ") || "—"}</span>
        </span>
      </label>
    </li>
  );
}

/**
 * Pase de lista para usarse en celular o tablet. Palomear actualiza al instante y las marcas se mandan en lote cada
 * segundo; si la conexión falla se conservan y se reintenta. Mientras está abierto se refresca cada 10 s.
 */
export default function RollCallDetail({
  initial,
  canUpdate,
  timeZone,
}: {
  initial: IRollCall;
  canUpdate: boolean;
  timeZone: string;
}) {
  const [rollCall, setRollCall] = useState(initial);
  // Marcas locales que el back aún no confirma (se ven encima de lo que llegó)
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [offline, setOffline] = useState(false);
  const [search, setSearch] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<"add" | "close" | "edit" | null>(null);
  // Por mandar y en camino (solo se leen fuera del render)
  const queue = useRef(new Map<string, boolean>());
  const sending = useRef<Map<string, boolean> | null>(null);

  const isOpen = rollCall.status === "open";
  const readOnly = !isOpen || !canUpdate;
  const id = rollCall.id;
  const pending = Object.keys(overrides).length;

  const people = rollCall.people.map((person) =>
    person.id in overrides ? { ...person, checked: overrides[person.id] } : person,
  );
  const counts = rollCallCounts(people);
  const query = normalizeText(search);
  const visible = people.filter(
    (person) =>
      (!onlyMissing || !person.checked) &&
      (!query || normalizeText(person.name).includes(query) || String(person.employeeNumber ?? "").includes(query)),
  );
  const groups = groupRollCallPeople(visible);
  // Los contadores de cada grupo son de todo el grupo, no solo de lo filtrado
  const groupTotals = new Map(groupRollCallPeople(people).map((group) => [group.key, group]));

  const reload = async () => {
    const res = await findRollCall(id);
    if (res.success && res.data) setRollCall(res.data);
  };

  // Ya cerrado (por alguien más o desde otro equipo): se descartan las marcas y queda en solo lectura
  const closedElsewhere = async (message: string) => {
    queue.current.clear();
    setOverrides({});
    await reload();
    await modalError(message);
  };

  // Envío en lote de las marcas pendientes
  useEffect(() => {
    if (!isOpen || !canUpdate) return;
    const flush = async () => {
      if (sending.current || !queue.current.size) return;
      const batch = new Map(queue.current);
      queue.current.clear();
      sending.current = batch;
      let res: ActionResponse<IRollCall> | null = null;
      try {
        res = await markRollCall(
          id,
          [...batch].map(([personId, checked]) => ({ personId, checked })),
        );
      } catch {
        res = null;
      }
      sending.current = null;
      // Quita de las marcas locales las de este lote (salvo las que se volvieron a tocar mientras tanto)
      const settle = () =>
        setOverrides((current) => {
          const next = { ...current };
          for (const key of batch.keys()) if (!queue.current.has(key)) delete next[key];
          return next;
        });

      if (res?.success && res.data) {
        setOffline(false);
        setRollCall(res.data);
        settle();
        return;
      }
      if (isRetryable(res)) {
        // Se regresan a la cola para el siguiente intento
        for (const [key, value] of batch) if (!queue.current.has(key)) queue.current.set(key, value);
        setOffline(true);
        return;
      }
      setOffline(false);
      if (res!.status === 409) {
        queue.current.clear();
        setOverrides({});
        const fresh = await findRollCall(id);
        if (fresh.success && fresh.data) setRollCall(fresh.data);
        await modalError(res!.message);
        return;
      }
      // Error definitivo: se revierte lo que no se guardó
      settle();
      await modalError(res!.message);
    };
    const timer = setInterval(() => void flush(), FLUSH_MS);
    return () => clearInterval(timer);
  }, [id, isOpen, canUpdate]);

  // Refresco mientras está abierto
  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(async () => {
      const res = await findRollCall(id).catch(() => null);
      if (res?.success && res.data) setRollCall(res.data);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [id, isOpen]);

  // Avisa antes de salir si quedan marcas sin guardar
  useEffect(() => {
    if (!pending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pending]);

  const toggle = (person: IRollCallPerson) => {
    if (readOnly) return;
    const checked = !person.checked;
    queue.current.set(person.id, checked);
    setOverrides((current) => ({ ...current, [person.id]: checked }));
  };

  const toggleGroup = (key: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const saveType = async (values: StartRollCallSchemaType) => {
    const res = await withLoading(updateRollCall(id, values), "Guardando...");
    if (!res.success || !res.data) {
      if (res.status === 409) {
        setDialog(null);
        await closedElsewhere(res.message);
        return;
      }
      await modalError(res.message);
      return false;
    }
    setDialog(null);
    setRollCall(res.data);
    await modalSuccess(res.message);
  };

  const openClose = async () => {
    if (pending) {
      await modalWarning("Aún se están guardando algunas marcas. Espera un momento e inténtalo de nuevo.");
      return;
    }
    setDialog("close");
  };

  const close = async (values: CloseRollCallSchemaType) => {
    const res = await withLoading(closeRollCall(id, values.notes), "Cerrando pase de lista...");
    if (!res.success || !res.data) {
      if (res.status === 409) {
        setDialog(null);
        await closedElsewhere(res.message);
        return;
      }
      await modalError(res.message);
      return false;
    }
    setDialog(null);
    setRollCall(res.data);
    await modalSuccess(res.message);
  };

  const progress = counts.total ? Math.round((counts.checked / counts.total) * 100) : 0;
  const status = ROLL_CALL_STATUS[rollCall.status] ?? { label: rollCall.status, badge: "badge-ghost" };

  return (
    <PendingNavigationRoot>
      <div className="mx-auto flex max-w-3xl flex-col gap-3">
        <PendingLink href={ROLL_CALLS_PATH} className="btn btn-ghost btn-sm self-start">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Pases de lista
        </PendingLink>

        {/* Encabezado fijo: tipo, inicio y el contador */}
        <div className="bg-base-100 border-base-300 rounded-box sticky top-0 z-10 flex flex-col gap-2 border p-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold">{ROLL_CALL_TYPE_LABELS[rollCall.type] ?? rollCall.type}</h1>
            <span className={`badge badge-soft badge-sm ${status.badge}`}>{status.label}</span>
            <span className="text-base-content/70 text-sm">Inició {formatDateTimeIn(rollCall.startedAt, timeZone)}</span>
            {!readOnly && (
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDialog("edit")}>
                <Pencil className="size-3.5" aria-hidden="true" />
                Editar
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-3xl font-bold tabular-nums">
              <span className="text-base font-medium">Presentes </span>
              {counts.checked} / {counts.total}
            </p>
            {counts.missing > 0 && (
              <p className="text-error text-lg font-semibold tabular-nums">Sin localizar: {counts.missing}</p>
            )}
          </div>
          <progress
            className="progress progress-success w-full"
            value={progress}
            max={100}
            aria-label="Avance del pase de lista"
          />
          {offline && (
            <p role="status" className="text-warning flex items-center gap-2 text-sm">
              <WifiOff className="size-4" aria-hidden="true" />
              Sin conexión: {pending} {pending === 1 ? "marca pendiente" : "marcas pendientes"}, se reintenta sola.
            </p>
          )}
        </div>

        {!isOpen && (
          <div className="alert alert-soft flex flex-col items-start gap-1">
            <span className="flex items-center gap-2 font-medium">
              <Lock className="size-4" aria-hidden="true" />
              Cerrado{rollCall.closedAt ? ` el ${formatDateTimeIn(rollCall.closedAt, timeZone)}` : ""}
              {rollCall.closedBy?.name ? ` por ${rollCall.closedBy.name}` : ""}
            </span>
          </div>
        )}
        {rollCall.notes && (
          <p className="text-sm break-words whitespace-pre-line">
            <span className="text-base-content/60">Notas: </span>
            {rollCall.notes}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {!readOnly && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setDialog("add")}>
              <UserPlus className="size-4" aria-hidden="true" />
              Agregar persona
            </button>
          )}
          <PdfButton href={rollCallPdfHref(id, true)} label="Imprimir en blanco" />
          <PdfButton href={rollCallPdfHref(id)} label="Imprimir" />
          {!readOnly && (
            <button type="button" className="btn btn-neutral btn-sm ml-auto" onClick={() => void openClose()}>
              <Lock className="size-4" aria-hidden="true" />
              Cerrar pase de lista
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="input input-lg min-w-0 flex-1">
            <Search className="size-5 opacity-50" aria-hidden="true" />
            <input
              type="search"
              placeholder="Buscar por nombre o número"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-error"
              checked={onlyMissing}
              onChange={(event) => setOnlyMissing(event.target.checked)}
            />
            Solo sin localizar
          </label>
        </div>

        {!rollCall.people.length ? (
          <StateMessage message="No había nadie dentro al iniciar. Agrega a las personas que estén en el punto de reunión." />
        ) : !groups.length ? (
          <StateMessage message={onlyMissing && !query ? "Todos están localizados." : "Nadie coincide con la búsqueda."} />
        ) : (
          <div className="flex flex-col gap-3">
            {groups.map((group) => {
              const totals = groupTotals.get(group.key) ?? group;
              // Buscando, los grupos se abren para ver las coincidencias
              const open = !!query || !collapsed.has(group.key);
              return (
                <section key={group.key} className="border-base-300 rounded-box overflow-hidden border">
                  <button
                    type="button"
                    className="bg-base-200 flex w-full items-center gap-2 px-3 py-3 text-left font-semibold"
                    aria-expanded={open}
                    onClick={() => toggleGroup(group.key)}
                  >
                    <ChevronDown className={`size-4 transition-transform ${open ? "" : "-rotate-90"}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1 break-words">{group.title}</span>
                    <span className={`tabular-nums ${totals.checked < totals.people.length ? "text-error" : "text-success"}`}>
                      {totals.checked} / {totals.people.length}
                    </span>
                  </button>
                  {open && (
                    <ul className="divide-base-200 divide-y">
                      {group.people.map((person) => (
                        <PersonRow
                          key={person.id}
                          person={person}
                          readOnly={readOnly}
                          timeZone={timeZone}
                          onToggle={() => toggle(person)}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {dialog === "edit" && (
        <RollCallTypeDialog
          initial={{ type: rollCall.type, notes: rollCall.notes }}
          onClose={() => setDialog(null)}
          onSubmit={saveType}
        />
      )}
      {dialog === "add" && (
        <AddPersonDialog
          rollCallId={id}
          onClose={() => setDialog(null)}
          onAdded={setRollCall}
          onClosedElsewhere={(message) => void closedElsewhere(message)}
        />
      )}
      {dialog === "close" && (
        <CloseRollCallDialog
          missing={counts.missing}
          initialNotes={rollCall.notes}
          onClose={() => setDialog(null)}
          onSubmit={close}
        />
      )}
    </PendingNavigationRoot>
  );
}
