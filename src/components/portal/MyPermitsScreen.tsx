"use client";

import { Eye, FileSignature, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { deleteMyPermit, findMyPermit } from "@/app/actions/portal-actions";
import Pagination from "@/components/ui/list/Pagination";
import { modalError } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { permitDuration, permitWhen, type IPermit } from "@/lib/adminEmployees/permits";
import type { IPortalPermitType } from "@/lib/portal/interface";
import PermitDetail, { IncidenceStatusBadge, PermitTypeCell } from "./PermitDetail";
import PermitFilters, { dropOpenParam } from "./PermitFilters";
import PermitRequestDialog from "./PermitRequestDialog";
import ReasonDialog from "./ReasonDialog";

/** Mis permisos: la lista con filtros, "Pedir permiso" y el detalle con las firmas. */
export default function MyPermitsScreen({
  permits,
  total,
  page,
  limit,
  error,
  types,
  typesError,
  today,
  timeZone,
  opened,
  openError,
}: {
  permits: IPermit[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
  types: IPortalPermitType[];
  typesError: string | null;
  today: string;
  timeZone: string;
  // Permiso que se abrió desde la campana (?open=id)
  opened: IPermit | null;
  openError: string | null;
}) {
  // Lo que responde el back en cada acción reemplaza el renglón (gana la versión más reciente)
  const [added, setAdded] = useState<IPermit[]>([]);
  const [updated, setUpdated] = useState<Record<string, IPermit>>({});
  const [removed, setRemoved] = useState<string[]>([]);
  const [open, setOpen] = useState<IPermit | null>(opened);
  const [requesting, setRequesting] = useState(false);
  const [deleting, setDeleting] = useState<IPermit | null>(null);

  useEffect(() => {
    // El permiso de la campana ya no existe o ya no lo puede ver (404)
    if (openError) void modalError(openError).then(dropOpenParam);
  }, [openError]);

  const latest = (permit: IPermit) => {
    const local = updated[permit.id];
    return local && local.updatedAt >= permit.updatedAt ? local : permit;
  };
  const known = new Set(permits.map((permit) => permit.id));
  const rows = [...added.filter((permit) => !known.has(permit.id)), ...permits]
    .filter((permit) => !removed.includes(permit.id))
    .map(latest);
  const current = open ? latest(open) : null;

  const close = () => {
    setOpen(null);
    dropOpenParam();
  };

  // 409 (ya lo autorizaron o lo rechazaron): se muestra y se vuelve a pedir el permiso
  const onDeleteFailure = async (permit: IPermit, res: { status: number; message: string }) => {
    await modalError(res.message);
    if (res.status !== 409) return;
    const fresh = await findMyPermit(permit.id);
    if (fresh.success && fresh.data) {
      const data = fresh.data;
      setUpdated((map) => ({ ...map, [data.id]: data }));
    }
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Mis permisos">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setRequesting(true)}>
          <Plus className="size-4" aria-hidden="true" />
          Pedir permiso
        </button>
      </PageTitle>
      <PermitFilters types={types} />

      <PendingSwap skeleton={<TableSkeleton columns={6} rows={6} />}>
        {error ? (
          <StateMessage variant="error" message={error} />
        ) : !rows.length ? (
          <StateMessage message="No tienes permisos con estos filtros." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr>
                    <th>Tipo</th>
                    <th>Cuándo</th>
                    <th>Duración</th>
                    <th>Regreso</th>
                    <th>Estado</th>
                    <th className="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((permit) => (
                    <tr key={permit.id} className="hover:bg-base-200 cursor-pointer" onClick={() => setOpen(permit)}>
                      <td>
                        <PermitTypeCell type={permit.type} />
                      </td>
                      <td className="whitespace-nowrap">{permitWhen(permit)}</td>
                      <td className="whitespace-nowrap">{permitDuration(permit)}</td>
                      <td className="whitespace-nowrap">{formatShortDate(permit.returnDate)}</td>
                      <td>
                        <IncidenceStatusBadge status={permit.status} />
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={(event) => {
                              event.stopPropagation();
                              setOpen(permit);
                            }}
                          >
                            <Eye className="size-3.5" aria-hidden="true" />
                            Ver
                          </button>
                          {permit.canDelete && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs text-error"
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleting(permit);
                              }}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Eliminar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} limit={limit} total={total + added.filter((permit) => !known.has(permit.id)).length} />
          </>
        )}
      </PendingSwap>

      {current && (
        <PermitDetail
          key={current.id}
          permit={current}
          timeZone={timeZone}
          onClose={close}
          actions={
            current.canDelete ? (
              <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setDeleting(current)}>
                <Trash2 className="size-4" aria-hidden="true" />
                Eliminar
              </button>
            ) : undefined
          }
        />
      )}
      {requesting && (
        <PermitRequestDialog
          types={types}
          typesError={typesError}
          today={today}
          onCreated={(permit) => setAdded((list) => [permit, ...list])}
          onClose={() => setRequesting(false)}
        />
      )}
      {deleting && (
        <ReasonDialog<{ id: string }>
          title="Eliminar permiso"
          required={false}
          submitLabel="Eliminar"
          loading="Eliminando permiso..."
          onConfirm={(reason) => deleteMyPermit(deleting.id, reason || undefined)}
          onSuccess={(res) => {
            toast.success(res.message);
            setRemoved((list) => [...list, deleting.id]);
            if (open?.id === deleting.id) close();
          }}
          onFailure={(res) => onDeleteFailure(deleting, res)}
          onClose={() => setDeleting(null)}
        >
          <p className="mb-2 flex items-start gap-2 text-sm">
            <FileSignature className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              {deleting.type.name} · {permitWhen(deleting)}. Solo puedes eliminarlo mientras está por autorizar.
            </span>
          </p>
        </ReasonDialog>
      )}
    </PendingNavigationRoot>
  );
}
