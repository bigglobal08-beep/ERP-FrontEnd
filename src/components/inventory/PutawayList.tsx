"use client";

import { PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchInventoryLocations, fetchStockKeepers, putawayStock } from "@/app/actions/inventory-actions";
import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import type { IInventoryLocation, IPendingPutaway } from "@/lib/inventory/interface";
import type { FilterGroup } from "@/lib/listSearch";

/** Tiempo que lleva en Recepción: "25 min", "3 h", "2 días". */
function waiting(since: string | null) {
  if (!since) return "-";
  const minutes = Math.max(Math.floor((Date.now() - new Date(since).getTime()) / 60_000), 0);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} h` : `${Math.floor(hours / 24)} ${Math.floor(hours / 24) === 1 ? "día" : "días"}`;
}

// setFixed: guardar la ubicación elegida como fija del producto (solo si no tiene una en ese almacén)
type Choice = { selected: boolean; quantity: string; toLocationId: string; setFixed: boolean };

/**
 * Pendientes de acomodar: lo que está en Recepción (ya es existencia, todavía no disponible). Se marca lo que se
 * acomoda, se confirma o cambia la ubicación sugerida (la fija del producto o donde ya hay existencia) y la cantidad
 * (por partes: lo que no se acomoda sigue en la lista). Acomodar crea el acomodo (ACO) por almacén.
 */
export default function PutawayList({
  rows,
  branchFilter,
  canPutaway,
  canSetFixed,
  tabs,
}: {
  rows: IPendingPutaway[];
  branchFilter: FilterGroup | null;
  // Acción «Acomodar» de Usuarios › Permisos
  canPutaway: boolean;
  // Puede editar la ubicación fija de los productos (permiso de Productos)
  canSetFixed: boolean;
  tabs: React.ReactNode;
}) {
  const router = useRouter();
  const [choices, setChoices] = useState<Record<string, Choice>>(() =>
    Object.fromEntries(rows.map((row) => [row.quantId, { selected: false, quantity: String(row.quantity), toLocationId: row.suggestedLocationId ?? "", setFixed: canSetFixed && !row.hasFixed }])),
  );
  const [locations, setLocations] = useState<Record<string, IInventoryLocation[]>>({});
  const [confirming, setConfirming] = useState(false);
  const [keepers, setKeepers] = useState<{ id: string; name: string; position: string | null }[]>([]);
  const [pickerId, setPickerId] = useState("");

  // Ubicaciones de almacenaje y surtido de cada almacén con pendientes
  useEffect(() => {
    const ids = [...new Set(rows.map((row) => row.warehouseId))];
    let alive = true;
    Promise.all(ids.map(async (id) => [id, ((await fetchInventoryLocations(id)).data ?? []).filter((item) => item.function === "storage" || item.function === "picking")] as const)).then(
      (entries) => alive && setLocations(Object.fromEntries(entries)),
    );
    return () => {
      alive = false;
    };
  }, [rows]);

  const set = (id: string, change: Partial<Choice>) => setChoices((current) => ({ ...current, [id]: { ...current[id], ...change } }));
  const picked = rows.filter((row) => choices[row.quantId]?.selected);
  const branches = [...new Set(picked.map((row) => row.branchId))];

  const start = async () => {
    if (!picked.length) return modalError("Marca lo que vas a acomodar.");
    for (const row of picked) {
      const choice = choices[row.quantId];
      const quantity = Number(choice.quantity);
      if (!choice.toLocationId) return modalError(`${row.product?.name ?? "Un renglón"}: elige la ubicación.`);
      if (!(quantity > 0) || quantity > row.quantity) return modalError(`${row.product?.name ?? "Un renglón"}: la cantidad va de más de 0 a ${row.quantity}.`);
      if (row.lotKind === "serial" && quantity !== 1) return modalError(`${row.product?.name ?? "Un renglón"}: una serie es una pieza.`);
    }
    if (branches.length > 1) return modalError("Acomoda una sucursal a la vez.");
    const res = await fetchStockKeepers(branches[0]);
    setKeepers(res.data ?? []);
    setPickerId("");
    setConfirming(true);
  };

  const submit = async () => {
    if (!pickerId) return modalError("Elige quién acomodó.");
    setConfirming(false);
    // Un acomodo por almacén
    const byWarehouse = new Map<string, IPendingPutaway[]>();
    for (const row of picked) byWarehouse.set(row.warehouseId, [...(byWarehouse.get(row.warehouseId) ?? []), row]);
    const folios: string[] = [];
    let fixedCount = 0;
    for (const [warehouseId, list] of byWarehouse) {
      const res = await withLoading(
        putawayStock({
          warehouseId,
          pickerId,
          lines: list.map((row) => ({
            productId: row.productId,
            ...(row.lotKind === "serial" ? { serials: [row.lotName ?? ""] } : { lotName: row.lotName }),
            quantity: Number(choices[row.quantId].quantity),
            fromLocationId: row.locationId,
            toLocationId: choices[row.quantId].toLocationId,
            setFixed: choices[row.quantId].setFixed,
          })),
        }),
        "Acomodando...",
      );
      if (!res.success) {
        router.refresh();
        return modalError(res.message);
      }
      if (res.data?.folio) folios.push(res.data.folio);
      fixedCount += ((res.dataExtra?.fixed as unknown[] | undefined) ?? []).length;
    }
    const saved = fixedCount ? ` Se guardó la ubicación fija de ${fixedCount} producto${fixedCount === 1 ? "" : "s"}.` : "";
    await modalSuccess(`Acomodo ${folios.join(", ")} aplicado: ya está disponible.${saved}`);
    router.refresh();
  };

  return (
    <ListLayout>
      {tabs}
      <ListToolbar
        filterGroups={branchFilter ? [branchFilter] : []}
        searchPlaceholder="Buscar por producto, SKU, lote o folio..."
        actions={
          canPutaway && (
            <button type="button" className="btn btn-primary btn-sm" onClick={start} disabled={!picked.length}>
              <PackageCheck className="size-4" />
              Acomodar{picked.length ? ` (${picked.length})` : ""}
            </button>
          )
        }
      />
      {confirming && (
        <FormDialog title="Acomodar" onClose={() => setConfirming(false)}>
          <p className="mb-3 text-sm">Se mueven {picked.length} renglones de Recepción a su ubicación y quedan disponibles.</p>
          <label className="mb-4 flex flex-col gap-1 text-sm">
            <span className="font-medium">Acomodó *</span>
            <select className="select select-sm w-full" value={pickerId} onChange={(event) => setPickerId(event.target.value)}>
              <option value="">Elige</option>
              {keepers.map((keeper) => (
                <option key={keeper.id} value={keeper.id}>
                  {keeper.name}
                  {keeper.position ? ` · ${keeper.position}` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-sm" onClick={() => setConfirming(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
              Acomodar
            </button>
          </div>
        </FormDialog>
      )}
      <ListBody>
        <PendingSwap skeleton={<TableSkeleton rows={8} columns={8} />}>
          {!rows.length ? (
            <StateMessage message="No hay nada por acomodar." />
          ) : (
            <div className={TABLE_WRAPPER}>
              <table className="table table-sm">
                <thead className={STICKY_HEAD}>
                  <tr>
                    {canPutaway && <th className="w-8" />}
                    <th>Producto</th>
                    <th>Lote / serie</th>
                    <th>Almacén</th>
                    <th>Llegó con</th>
                    <th>En Recepción</th>
                    <th className="text-right">Cantidad</th>
                    {canPutaway && <th>Acomodar</th>}
                    {canPutaway && <th>En</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const choice = choices[row.quantId];
                    return (
                      <tr key={row.quantId} className={choice?.selected ? "bg-base-200" : ""}>
                        {canPutaway && (
                          <td>
                            <input
                              type="checkbox"
                              className="checkbox checkbox-sm"
                              checked={!!choice?.selected}
                              onChange={(event) => set(row.quantId, { selected: event.target.checked })}
                              aria-label="Acomodar"
                            />
                          </td>
                        )}
                        <td>{row.product ? `${row.product.sku ? `${row.product.sku} · ` : ""}${row.product.name}` : row.productId}</td>
                        <td className="text-xs">
                          {row.lotName ?? "-"}
                          {row.expiryDate && <span className="text-base-content/60 block">Caduca {row.expiryDate}</span>}
                        </td>
                        <td>
                          {row.warehouseCode} <span className="text-base-content/60 text-xs">{row.locationCode}</span>
                        </td>
                        <td className="text-xs">
                          {row.sources.length
                            ? row.sources.map((source) => (
                                <span key={source.documentId} className="block">
                                  <span className="font-mono">{source.folio}</span>
                                  {source.purchaseFolio && <span className="text-base-content/60"> · OC {source.purchaseFolio}</span>}
                                  {row.sources.length > 1 && <span className="text-base-content/60"> ({source.quantity})</span>}
                                </span>
                              ))
                            : "-"}
                        </td>
                        <td className="whitespace-nowrap">{waiting(row.since)}</td>
                        <td className="text-right tabular-nums">{row.quantity}</td>
                        {canPutaway && (
                          <td>
                            <input
                              type="number"
                              className="input input-sm w-24 text-right"
                              min={0}
                              max={row.quantity}
                              step="any"
                              disabled={row.lotKind === "serial"}
                              value={choice?.quantity ?? ""}
                              onChange={(event) => set(row.quantId, { quantity: event.target.value, selected: true })}
                              aria-label="Cantidad a acomodar"
                            />
                          </td>
                        )}
                        {canPutaway && (
                          <td>
                            <select
                              className="select select-sm w-full max-w-xs"
                              value={choice?.toLocationId ?? ""}
                              onChange={(event) => set(row.quantId, { toLocationId: event.target.value, selected: true })}
                              aria-label="Ubicación"
                            >
                              <option value="">Elige</option>
                              {(locations[row.warehouseId] ?? []).map((location) => (
                                <option key={location.id} value={location.id}>
                                  {location.fullCode} · {location.name}
                                  {location.id === row.suggestedLocationId ? (row.suggestedReason === "fixed" ? " (fija)" : " (con existencia)") : ""}
                                </option>
                              ))}
                            </select>
                            {canSetFixed && !row.hasFixed && (
                              <label className="mt-1 flex items-center gap-1 text-xs">
                                <input
                                  type="checkbox"
                                  className="checkbox checkbox-xs"
                                  checked={!!choice?.setFixed}
                                  onChange={(event) => set(row.quantId, { setFixed: event.target.checked })}
                                />
                                Guardar como ubicación fija
                              </label>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </PendingSwap>
      </ListBody>
    </ListLayout>
  );
}
