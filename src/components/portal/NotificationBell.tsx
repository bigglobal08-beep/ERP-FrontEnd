"use client";

import { Bell, CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  fetchNotificationCount,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/app/actions/portal-actions";
import { relativeTime } from "@/lib/adminEmployees/attendance";
import {
  MY_OVERTIME_PATH,
  MY_PERMITS_PATH,
  MY_VACATIONS_PATH,
  myAbsenceActHref,
  myCertificateHref,
  myPenaltyHref,
  NOTIFICATIONS_POLL_MS,
  openOvertimeHref,
  openPermitHref,
  openVacationHref,
  TO_SIGN_PATH,
  type INotification,
} from "@/lib/portal/interface";

const pendingOf = (extra: Record<string, unknown> | undefined) => (typeof extra?.pending === "number" ? extra.pending : null);

/**
 * Campana del portal: contador cada 60 segundos y, al abrirla, los últimos 20 avisos. Solo se monta si la persona
 * tiene portal (empleado o usuario ligado a un empleado).
 */
export default function NotificationBell() {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [items, setItems] = useState<INotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      // Con la pestaña oculta no se pide: se actualiza al volver
      if (document.visibilityState !== "visible") return;
      const res = await fetchNotificationCount();
      if (alive && res.success && res.data) setCount(res.data.pending);
    };
    void refresh();
    const timer = window.setInterval(refresh, NOTIFICATIONS_POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const load = async () => {
    if (loading) return;
    setLoading(true);
    const res = await fetchNotifications(20);
    setLoading(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    setError(null);
    setItems(res.data ?? []);
    const pending = pendingOf(res.dataExtra);
    if (pending !== null) setCount(pending);
  };

  const close = () => {
    // El dropdown de daisyUI se abre con el foco: al quitarlo se cierra
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };

  const open = async (item: INotification) => {
    close();
    if (item.status === "pending") {
      setItems((current) => current?.map((entry) => (entry.id === item.id ? { ...entry, status: "read" } : entry)) ?? null);
      setCount((current) => Math.max(0, current - 1));
    }
    // Se marca aunque ya esté leído: el back no cambia los complete
    void markNotificationRead(item.id);
    // Acta: firma y resultado llevan a su detalle en el portal (ahí se lee y se firma)
    if (item.ref.type === "absenceAct") {
      router.push(myAbsenceActHref(item.ref.id));
      return;
    }
    // Penalización: firma y "cancelada" llevan a su detalle en el portal
    if (item.ref.type === "penalty") {
      router.push(myPenaltyHref(item.ref.id));
      return;
    }
    // Constancia: firma y "cancelada" llevan a su detalle en el portal
    if (item.ref.type === "certificate") {
      router.push(myCertificateHref(item.ref.id));
      return;
    }
    if (item.ref.type === "overtime") {
      router.push(openOvertimeHref(item.kind === "signature" ? TO_SIGN_PATH : MY_OVERTIME_PATH, item.ref.id));
      return;
    }
    if (item.ref.type === "vacation") {
      router.push(openVacationHref(item.kind === "signature" ? TO_SIGN_PATH : MY_VACATIONS_PATH, item.ref.id));
      return;
    }
    router.push(openPermitHref(item.kind === "signature" ? TO_SIGN_PATH : MY_PERMITS_PATH, item.ref.id));
  };

  const readAll = async () => {
    const res = await markAllNotificationsRead();
    if (!res.success) {
      setError(res.message);
      return;
    }
    setCount(0);
    setItems((current) => current?.map((entry) => (entry.status === "pending" ? { ...entry, status: "read" } : entry)) ?? null);
  };

  return (
    <div className="dropdown dropdown-end">
      <div
        tabIndex={0}
        role="button"
        aria-label={count ? `Avisos: ${count} sin leer` : "Avisos"}
        className="btn btn-ghost btn-circle btn-sm indicator"
        onFocus={() => void load()}
      >
        <Bell className="size-5" />
        {count > 0 && <span className="badge badge-primary badge-xs indicator-item">{count > 99 ? "99+" : count}</span>}
      </div>
      <div
        tabIndex={-1}
        className="dropdown-content bg-base-100 rounded-box z-20 mt-3 flex max-h-[70vh] w-80 max-w-[calc(100vw-1.5rem)] flex-col shadow"
      >
        <div className="border-base-200 flex items-center justify-between gap-2 border-b px-3 py-2">
          <span className="font-semibold">Avisos</span>
          <button type="button" className="btn btn-ghost btn-xs" disabled={!count} onClick={() => void readAll()}>
            <CheckCheck className="size-3.5" aria-hidden="true" />
            Marcar todo como leído
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto">
          {error ? (
            <p className="text-error p-3 text-sm">{error}</p>
          ) : items === null ? (
            <div className="flex justify-center p-4">
              <span className="loading loading-spinner loading-sm" aria-label="Cargando avisos" />
            </div>
          ) : !items.length ? (
            <div className="text-base-content/60 flex flex-col items-center gap-1 p-4 text-sm">
              <Bell className="size-5" aria-hidden="true" />
              No tienes avisos.
            </div>
          ) : (
            <ul className="divide-base-200 divide-y">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`hover:bg-base-200 flex w-full gap-2 px-3 py-2 text-left text-sm ${item.status === "complete" ? "opacity-60" : ""}`}
                    onClick={() => void open(item)}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 size-2 shrink-0 rounded-full ${item.status === "pending" ? "bg-primary" : "bg-transparent"}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className={`block break-words ${item.status === "pending" ? "font-semibold" : ""}`}>{item.title}</span>
                      <span className="text-base-content/70 block break-words text-xs">{item.message}</span>
                      <span className="text-base-content/50 block text-xs">
                        {relativeTime(item.createdAt)}
                        {item.status === "complete" && " · Ya atendido"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
