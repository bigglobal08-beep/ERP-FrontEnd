"use client";

import { CalendarClock, Megaphone, Monitor, Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { deleteCheckerNotice, updateCheckerNotice } from "@/app/actions/checker-notices-actions";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import {
  CHECKER_NOTICE_STATUS,
  CHECKER_NOTICE_STATUSES,
  noticeDatesText,
  type CheckerNoticeStatus,
  type ICheckerNotice,
  type ICheckerNoticesSummary,
} from "@/lib/adminEmployees/checkerNotices";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import CheckerNoticeDialog from "./CheckerNoticeDialog";

type Checker = { id: string; name: string };

/** Cambia filtros de la URL; cualquiera regresa a la primera página. */
function useUpdateFilters() {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    navigate(`${pathname}?${params.toString()}`);
  };
}

/** Pestañas por estado con su contador (de summary), más Todos. */
function StatusTabs({ summary, status }: { summary: ICheckerNoticesSummary; status: CheckerNoticeStatus | null }) {
  const update = useUpdateFilters();
  const total = CHECKER_NOTICE_STATUSES.reduce((sum, key) => sum + summary[key], 0);
  const tabs: { value: CheckerNoticeStatus | null; label: string; count: number }[] = [
    ...CHECKER_NOTICE_STATUSES.map((key) => ({ value: key, label: CHECKER_NOTICE_STATUS[key].tab, count: summary[key] })),
    { value: null, label: "Todos", count: total },
  ];
  return (
    <div role="tablist" className="tabs tabs-border mb-3 overflow-x-auto">
      {tabs.map((tab) => (
        <button
          key={tab.label}
          type="button"
          role="tab"
          aria-selected={status === tab.value}
          className={`tab gap-2 whitespace-nowrap ${status === tab.value ? "tab-active" : ""}`}
          onClick={() => update({ status: tab.value ?? "" })}
        >
          {tab.label}
          <span className="badge badge-sm badge-ghost tabular-nums">{tab.count}</span>
        </button>
      ))}
    </div>
  );
}

function CheckerFilter({ checkers }: { checkers: Checker[] }) {
  const update = useUpdateFilters();
  const searchParams = useSearchParams();
  return (
    <select
      aria-label="Filtrar por checador"
      className="select select-sm w-48"
      value={searchParams.get("checkerId") ?? ""}
      onChange={(event) => update({ checkerId: event.target.value })}
    >
      <option value="">Checador: todos</option>
      {checkers.map((checker) => (
        <option key={checker.id} value={checker.id}>
          {checker.name}
        </option>
      ))}
    </select>
  );
}

function NoticeCard({
  notice,
  timeZone,
  access,
  onEdit,
}: {
  notice: ICheckerNotice;
  timeZone: string;
  access: IModuleAccess;
  onEdit: () => void;
}) {
  const router = useRouter();
  const status = CHECKER_NOTICE_STATUS[notice.status];
  const [imageFailed, setImageFailed] = useState(false);

  const togglePause = async () => {
    const pausing = notice.active;
    const confirmed = await modalConfirm(
      pausing
        ? "Deja de mostrarse en los checadores hasta que lo reanudes."
        : "Vuelve a mostrarse en los checadores dentro de sus fechas.",
      { title: pausing ? "¿Pausar el aviso?" : "¿Reanudar el aviso?", confirmText: pausing ? "Pausar" : "Reanudar" },
    );
    if (!confirmed) return;
    const res = await withLoading(
      updateCheckerNotice(notice.id, { active: !pausing }),
      pausing ? "Pausando aviso..." : "Reanudando aviso...",
    );
    if (!res.success) return modalError(res.message);
    router.refresh();
    await modalSuccess(res.message);
  };

  const remove = async () => {
    const confirmed = await modalConfirm("El aviso deja de mostrarse y se borra su imagen.", {
      title: "¿Eliminar el aviso?",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!confirmed) return;
    const res = await withLoading(deleteCheckerNotice(notice.id), "Eliminando aviso...");
    if (!res.success) return modalError(res.message);
    router.refresh();
    await modalSuccess(res.message);
  };

  return (
    <article className={`card card-border bg-base-100 overflow-hidden ${notice.status === "expired" ? "opacity-70" : ""}`}>
      <figure className="h-32">
        {notice.imageUrl && !imageFailed ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL firmada externa
          <img src={notice.imageUrl} alt="" className="size-full object-cover" onError={() => setImageFailed(true)} />
        ) : (
          <div className="bg-primary text-primary-content flex size-full items-center justify-center p-4">
            <Megaphone className="size-8 opacity-80" aria-hidden="true" />
          </div>
        )}
      </figure>
      <div className="card-body gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="card-title text-base break-words">{notice.title}</h2>
          <span className={`badge badge-soft badge-sm shrink-0 whitespace-nowrap ${status.badge}`}>{status.label}</span>
        </div>
        {notice.text && (
          <p className="text-base-content/70 line-clamp-3 text-sm break-words whitespace-pre-line">{notice.text}</p>
        )}
        <p className="text-base-content/70 flex items-start gap-1 text-xs">
          <Monitor className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {notice.allCheckers ? "En todos los checadores" : notice.checkers.map((checker) => checker.name).join(", ") || "-"}
        </p>
        <p className="text-base-content/70 flex items-start gap-1 text-xs">
          <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {noticeDatesText(notice, timeZone)}
        </p>
        {(access.update || access.delete) && (
          <div className="card-actions mt-1 justify-end">
            {access.update && (
              <>
                <button type="button" className="btn btn-ghost btn-xs" onClick={onEdit}>
                  <Pencil className="size-3.5" aria-hidden="true" />
                  Editar
                </button>
                <button type="button" className="btn btn-ghost btn-xs" onClick={togglePause}>
                  {notice.active ? (
                    <Pause className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="size-3.5" aria-hidden="true" />
                  )}
                  {notice.active ? "Pausar" : "Reanudar"}
                </button>
              </>
            )}
            {access.delete && (
              <button type="button" className="btn btn-ghost btn-xs text-error" onClick={remove}>
                <Trash2 className="size-3.5" aria-hidden="true" />
                Eliminar
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/** Avisos del tablero en tarjetas (se parecen a lo que ve la tablet), con pestañas por estado y filtro por checador. */
export default function CheckerNoticesScreen({
  notices,
  total,
  page,
  limit,
  summary,
  status,
  checkers,
  timeZone,
  access,
}: {
  notices: ICheckerNotice[];
  total: number;
  page: number;
  limit: number;
  summary: ICheckerNoticesSummary;
  status: CheckerNoticeStatus | null;
  // Checadores activos (o, sin permiso de verlos, los que ya tienen los avisos)
  checkers: Checker[];
  // Zona de la empresa: fechas de las tarjetas y del formulario
  timeZone: string;
  access: IModuleAccess;
}) {
  // undefined = cerrado; null = nuevo
  const [editing, setEditing] = useState<ICheckerNotice | null | undefined>(undefined);

  return (
    <PendingNavigationRoot>
      <PageTitle title="Avisos del tablero">
        {access.create && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing(null)}>
            <Plus className="size-4" aria-hidden="true" />
            Nuevo aviso
          </button>
        )}
      </PageTitle>
      {editing !== undefined && (
        <CheckerNoticeDialog notice={editing} checkers={checkers} timeZone={timeZone} onClose={() => setEditing(undefined)} />
      )}
      <StatusTabs summary={summary} status={status} />
      <ListToolbar
        filterGroups={[]}
        actions={<CheckerFilter checkers={checkers} />}
        searchPlaceholder="Buscar por título o texto..."
      />
      <PendingSwap skeleton={<TableSkeleton columns={3} rows={6} />}>
        {!notices.length ? (
          <StateMessage message="No hay avisos. Publica uno para mostrarlo en los checadores" />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {notices.map((notice) => (
                <NoticeCard
                  key={notice.id}
                  notice={notice}
                  timeZone={timeZone}
                  access={access}
                  onEdit={() => setEditing(notice)}
                />
              ))}
            </div>
            <Pagination page={page} limit={limit} total={total} />
          </>
        )}
      </PendingSwap>
    </PendingNavigationRoot>
  );
}
