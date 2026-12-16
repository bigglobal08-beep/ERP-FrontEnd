"use client";

import { useEffect, useState } from "react";
import { checkPickLine, fetchPickSources } from "@/app/actions/sales-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import type { IPickSource, IPickSources, IToPickOrder } from "@/lib/sales/interface";

// Partida en pantalla: de qué existencia, cuánto y si ya está palomeada (guardada en el pedido)
type Row = { saleLineId: string; source: number; quantity: string; serials: string[]; checked: boolean; saving: boolean };

const sourceLabel = (source: IPickSource) =>
  [source.locationCode, source.lotName && `lote ${source.lotName}`, source.expiryDate && `cad. ${source.expiryDate}`].filter(Boolean).join(" · ") ||
  "Existencia";

/**
 * Surtido en curso de un pedido tomado: el almacenista palomea cada partida conforme la toma (cantidad parcial
 * permitida; se ve lo pendiente) y de dónde. Cada check se guarda al momento (si se cierra, el avance sigue).
 * "Terminar surtido" crea el envío con lo palomeado; lo demás sigue en Por surtir.
 */
export default function PickDialog({ order, onFinish, onClose }: { order: IToPickOrder; onFinish: () => void; onClose: () => void }) {
  // Existencias y partidas juntas: nunca hay partidas sin sus existencias cargadas
  const [state, setState] = useState<{ data: IPickSources; rows: Row[] } | null>(null);
  const [error, setError] = useState("");
  const data = state?.data ?? null;
  const rows = state?.rows ?? [];

  useEffect(() => {
    fetchPickSources(order.orderId).then((res) => {
      if (!res.success || !res.data) return setError(res.message);
      const loaded = res.data;
      setState({
        data: loaded,
        rows: loaded.lines.map((line) => {
          const checked = line.checked;
          const sourceIndex = checked
            ? line.sources.findIndex((source) => source.locationId === checked.fromLocationId && source.lotName === checked.lotName)
            : 0;
          return {
            saleLineId: line.saleLineId,
            source: Math.max(sourceIndex, 0),
            quantity: String(checked ? checked.quantity : line.tracking === "serial" ? 0 : Math.min(line.pending, line.sources[0]?.quantity ?? line.pending)),
            serials: checked?.serials ?? [],
            checked: !!checked,
            saving: false,
          };
        }),
      });
    });
  }, [order.orderId]);

  const lineOf = (id: string) => (data?.lines ?? []).find((line) => line.saleLineId === id)!;
  const update = (id: string, change: Partial<Row>) =>
    setState((current) => (current ? { ...current, rows: current.rows.map((row) => (row.saleLineId === id ? { ...row, ...change } : row)) } : current));
  // Lo más que se puede tomar: lo pendiente o lo que hay en la existencia elegida (lo menor)
  const maxOf = (row: Row) => {
    const line = lineOf(row.saleLineId);
    const source = line.sources[row.source];
    return source ? Math.min(line.pending, source.quantity) : line.pending;
  };
  const qtyOf = (row: Row) => (lineOf(row.saleLineId).tracking === "serial" ? row.serials.length : Number(row.quantity) || 0);

  // Guarda el check (o lo quita) en el pedido
  const save = async (row: Row, checked: boolean) => {
    setError("");
    const line = lineOf(row.saleLineId);
    const quantity = qtyOf(row);
    if (checked) {
      if (quantity <= 0) return setError(`${line.name}: indica cuánto tomaste.`);
      if (quantity > line.pending + 1e-9) return setError(`${line.name}: quedan ${line.pending} por surtir.`);
      const source = line.sources[row.source];
      if (line.tracking !== "serial" && (data?.usesLocations || line.tracking === "lot") && !source)
        return setError(`${line.name}: no hay existencia de dónde surtir.`);
      if (source && line.tracking !== "serial" && quantity > source.quantity + 1e-9)
        return setError(`${line.name}: en ${sourceLabel(source)} hay ${source.quantity}.`);
      // Series de una misma ubicación (la del check)
      const serialLocations = new Set(row.serials.map((serial) => line.sources.find((item) => item.serial === serial)?.locationId ?? ""));
      if (line.tracking === "serial" && serialLocations.size > 1) return setError(`${line.name}: marca series de una sola ubicación por surtido.`);
    }
    update(row.saleLineId, { saving: true });
    const source = line.sources[row.source];
    const serialSource = line.tracking === "serial" ? line.sources.find((item) => item.serial === row.serials[0]) : undefined;
    const res = await checkPickLine(order.orderId, {
      saleLineId: row.saleLineId,
      quantity: checked ? quantity : 0,
      fromLocationId: (line.tracking === "serial" ? serialSource?.locationId : source?.locationId) ?? null,
      lotName: line.tracking === "lot" ? (source?.lotName ?? null) : null,
      ...(line.tracking === "serial" && { serials: row.serials }),
    });
    if (!res.success) {
      update(row.saleLineId, { saving: false });
      return setError(res.message);
    }
    update(row.saleLineId, { saving: false, checked });
  };

  const total = rows.length;
  const done = rows.filter((row) => row.checked).length;
  const percent = total ? Math.round((done / total) * 100) : 0;

  return (
    <FormDialog title={`Surtir ${order.folio} · ${order.client}`} onClose={onClose} wide="xl">
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <span>
          Surtiendo: <span className="font-semibold">{order.picking?.keeperName ?? "-"}</span>
        </span>
        <progress className="progress progress-primary w-48" value={percent} max={100} />
        <span className="tabular-nums">
          {done} de {total} partidas · {percent} %
        </span>
      </div>
      <p className="text-base-content/70 mb-3 text-sm">
        Palomea cada partida conforme la tomas (puede ser parcial). Al terminar, {data?.usesLocations ? "lo palomeado pasa a Embarque y " : ""}queda en
        revisión; lo demás sigue pendiente.
      </p>
      {!data ? (
        <p className="text-sm">{error || "Cargando existencias..."}</p>
      ) : (
        <div className="border-base-300 rounded-box mb-4 overflow-x-auto border">
          <table className="table table-sm">
            <thead>
              <tr>
                <th className="w-10" />
                <th className="w-10 text-right">#</th>
                <th>Producto</th>
                <th className="text-right">Pendiente</th>
                <th>De dónde</th>
                <th>Tomó</th>
                <th className="text-right">Queda</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const line = lineOf(row.saleLineId);
                const quantity = qtyOf(row);
                const left = Math.max(line.pending - (row.checked ? quantity : 0), 0);
                return (
                  <tr key={row.saleLineId} className={row.checked ? "bg-success/10" : ""}>
                    <td>
                      <input
                        type="checkbox"
                        className="checkbox checkbox-success checkbox-sm"
                        checked={row.checked}
                        disabled={row.saving}
                        onChange={(event) => save(row, event.target.checked)}
                        aria-label="Surtida"
                      />
                    </td>
                    <td className="text-base-content/60 text-right tabular-nums">{line.lineNumber}</td>
                    <td>
                      <span className="font-medium">
                        {line.sku ? `${line.sku} · ` : ""}
                        {line.name}
                      </span>
                    </td>
                    <td className="text-right tabular-nums">{line.pending}</td>
                    <td className="min-w-64">
                      {line.tracking === "serial" ? (
                        <div className="flex max-h-32 flex-col gap-1 overflow-y-auto">
                          {line.sources.length === 0 && <span className="text-error text-xs">Sin series disponibles</span>}
                          {line.sources.map((source) => (
                            <label key={source.serial} className="flex items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                className="checkbox checkbox-xs"
                                disabled={row.checked}
                                checked={row.serials.includes(source.serial!)}
                                onChange={(event) =>
                                  update(row.saleLineId, {
                                    serials: event.target.checked ? [...row.serials, source.serial!] : row.serials.filter((item) => item !== source.serial),
                                  })
                                }
                              />
                              {source.serial} {source.locationCode && <span className="text-base-content/60">· {source.locationCode}</span>}
                            </label>
                          ))}
                        </div>
                      ) : line.sources.length ? (
                        <select
                          className="select select-sm w-full"
                          value={row.source}
                          disabled={row.checked}
                          onChange={(event) => {
                            const source = Number(event.target.value);
                            const max = Math.min(line.pending, line.sources[source]?.quantity ?? line.pending);
                            update(row.saleLineId, { source, quantity: String(Math.min(Number(row.quantity) || 0, max) || max) });
                          }}
                        >
                          {line.sources.map((source, sourceIndex) => (
                            <option key={sourceIndex} value={sourceIndex}>
                              {`${sourceLabel(source)} · hay ${source.quantity}${source.fixed ? " · fija" : ""}`}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-error text-xs">Sin existencia en el almacén</span>
                      )}
                    </td>
                    <td>
                      {line.tracking === "serial" ? (
                        <span className="tabular-nums">{row.serials.length}</span>
                      ) : (
                        <input
                          type="number"
                          className="input input-sm w-24 text-right"
                          min={0}
                          max={maxOf(row)}
                          step="any"
                          value={row.quantity}
                          disabled={row.checked}
                          // Tope: lo pendiente o lo que hay en la ubicación elegida (lo menor); escribir más lo baja al tope
                          onChange={(event) => {
                            const value = event.target.value;
                            const max = maxOf(row);
                            update(row.saleLineId, { quantity: value !== "" && Number(value) > max ? String(max) : value });
                          }}
                          aria-label="Cantidad que tomó"
                        />
                      )}
                    </td>
                    <td
                      className={`text-right tabular-nums ${left > 0 && row.checked ? "text-warning font-semibold" : ""}`}
                      title={left > 0 && row.checked ? "Queda pendiente para otro surtido" : undefined}
                    >
                      {row.checked ? left : "-"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {error && data && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar (el avance se guarda)
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={onFinish} disabled={!data || done === 0 || rows.some((row) => row.saving)}>
          Terminar surtido
        </button>
      </div>
    </FormDialog>
  );
}
