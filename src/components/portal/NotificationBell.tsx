"use client";

import { Bell, CheckCheck, FileClock, Truck, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  fetchNotificationCount,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/app/actions/portal-actions";
import {
  fetchUserNotificationCount,
  fetchUserNotifications,
  markAllUserNotificationsRead,
  markUserNotificationRead,
} from "@/app/actions/notifications-actions";
import { employeeDocsHref } from "@/lib/adminEmployees/routes";
import { MY_DELIVERIES_PATH } from "@/lib/logistics/routes";
import { relativeTime } from "@/lib/adminEmployees/attendance";
import {
  MY_OVERTIME_PATH,
  MY_PERMITS_PATH,
  MY_VACATIONS_PATH,
  myAbsenceActHref,
  // myCertificateHref,
  myPenaltyHref,
  NOTIFICATIONS_POLL_MS,
  openOvertimeHref,
  openPermitHref,
  openVacationHref,
  TO_SIGN_PATH,
  type INotification,
} from "@/lib/portal/interface";

const pendingOf = (extra: Record<string, unknown> | undefined) => (typeof extra?.pending === "number" ? extra.pending : null);

// portal: /tenant/me/notifications (empleado con NIP). erp: /tenant/notifications (usuario del ERP; si está ligado a
// un empleado, trae también los avisos de su empleado)
const SOURCES = {
  portal: { count: fetchNotificationCount, list: fetchNotifications, read: markNotificationRead, readAll: markAllNotificationsRead },
  erp: {
    count: fetchUserNotificationCount,
    list: fetchUserNotifications,
    read: markUserNotificationRead,
    readAll: markAllUserNotificationsRead,
  },
};

// Documento por vencer: ámbar; vencido: rojo (el back solo distingue por el título)
const isExpired = (item: INotification) => /vencido/i.test(item.title);

/**
 * Campana: contador cada 60 segundos y, al abrirla, los últimos 20 avisos. En el portal del empleado usa sus avisos;
 * en el ERP la tiene cualquier usuario.
 */
export default function NotificationBell({ source = "portal" }: { source?: keyof typeof SOURCES }) {
  const { count: fetchCount, list: fetchList, read: markRead, readAll: markAllRead } = SOURCES[source];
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
      const res = await fetchCount();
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
  }, [fetchCount]);

  const load = async () => {
    if (loading) return;
    setLoading(true);
    const res = await fetchList(20);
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
    void markRead(item.id);
    // Entrega o recolección asignada al chofer
    if (item.kind === "delivery") {
      router.push(MY_DELIVERIES_PATH);
      return;
    }
    // Visita: solo informa, no hay nada que abrir
    if (item.kind === "visitor") return;
    // Documento por vencer: el expediente del empleado, en la pestaña Documentos
    if (item.kind === "docExpiring") {
      if (item.employeeId) router.push(employeeDocsHref(item.employeeId));
      return;
    }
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
    // CONSTANCIAS OCULTAS: un aviso anterior solo se marca como leído
    if (item.ref.type === "certificate") {
      // router.push(myCertificateHref(item.ref.id));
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
    const res = await markAllRead();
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
        className="dropdown-content bg-base-100 rounded-box z-20 mt-3 w-80 max-w-[calc(100vw-1.5rem)] shadow"
      >
        {/* flex va aquí y no en dropdown-content: ahí le gana al display:none de daisyUI y el panel cerrado, invisible,
            recibe los clics de los botones que quedan debajo */}
        <div className="flex max-h-[70vh] flex-col">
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
                      {item.kind === "docExpiring" && (
                        <FileClock
                          aria-hidden="true"
                          className={`mt-0.5 size-4 shrink-0 ${isExpired(item) ? "text-error" : "text-warning"}`}
                        />
                      )}
                      {item.kind === "delivery" && <Truck aria-hidden="true" className="text-info mt-0.5 size-4 shrink-0" />}
                      {item.kind === "visitor" && <UserRound aria-hidden="true" className="text-info mt-0.5 size-4 shrink-0" />}
                      <span className="min-w-0 flex-1">
                        <span className={`block break-words ${item.status === "pending" ? "font-semibold" : ""}`}>{item.title}</span>
                        <span className="text-base-content/70 block break-words text-xs">{item.message}</span>
                        <span className="text-base-content/50 block text-xs">
                          {relativeTime(item.createdAt)}
                          {item.status === "complete" && item.kind !== "docExpiring" && item.kind !== "visitor" && " · Ya atendido"}
                          {item.status === "complete" && item.kind === "visitor" && (
                            <span className="badge badge-soft badge-neutral badge-xs ml-1">Ya salió</span>
                          )}
                          {item.status === "complete" && item.kind === "docExpiring" && (
                            <span className="badge badge-soft badge-success badge-xs ml-1">Renovado</span>
                          )}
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
    </div>
  );
}
