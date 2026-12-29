"use client";

import IconLabel from "@/components/ui/IconLabel";
import useBranchLock from "@/hooks/useBranchLock";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { createGlobalInvoice, fetchGlobalCandidates } from "@/app/actions/invoices-actions";
import { withLoading } from "@/components/ui/modal/modal";
import { GLOBAL_PERIODICITY_LABELS, moneyText, type GlobalPeriodicity, type IGlobalCandidate } from "@/lib/invoices/interface";
import { invoiceHref } from "@/lib/invoices/routes";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
const shift = (day: string, days: number) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** Periodo sugerido según la periodicidad: el último cerrado (ayer, semana pasada, quincena, mes o bimestre anterior). */
function suggestedPeriod(periodicity: GlobalPeriodicity): { from: string; to: string } {
  const now = today();
  const [year, month, day] = now.split("-").map(Number);
  const monthStart = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}-01`;
  const monthEnd = (y: number, m: number) => shift(m === 12 ? `${y + 1}-01-01` : monthStart(y, m + 1), -1);
  const prev = (y: number, m: number, back: number) => {
    const index = y * 12 + (m - 1) - back;
    return [Math.floor(index / 12), (index % 12) + 1] as const;
  };
  if (periodicity === "01") {
    const yesterday = shift(now, -1);
    return { from: yesterday, to: yesterday };
  }
  if (periodicity === "02") {
    // Lunes a domingo de la semana pasada, recortada al mes (la global no cruza meses)
    const weekday = (new Date(`${now}T12:00:00Z`).getUTCDay() + 6) % 7;
    let from = shift(now, -weekday - 7);
    const to = shift(from, 6);
    if (from.slice(0, 7) !== to.slice(0, 7)) from = `${to.slice(0, 7)}-01`;
    return { from, to };
  }
  if (periodicity === "03") {
    if (day > 15) return { from: monthStart(year, month), to: `${now.slice(0, 7)}-15` };
    const [y, m] = prev(year, month, 1);
    return { from: `${monthStart(y, m).slice(0, 8)}16`, to: monthEnd(y, m) };
  }
  if (periodicity === "04") {
    const [y, m] = prev(year, month, 1);
    return { from: monthStart(y, m), to: monthEnd(y, m) };
  }
  // Bimestral: el bimestre anterior (ene-feb, mar-abr, ...)
  const startMonth = Math.floor((month - 1) / 2) * 2 + 1;
  const [y, m] = prev(year, startMonth, 2);
  return { from: monthStart(y, m), to: monthEnd(y, m + 1) };
}

/**
 * Nueva factura global a público en general: sucursal, periodicidad y periodo; lista las ventas de mostrador del
 * periodo (No requiere factura o del cliente Público en general) con lo entregado por facturar y se pueden dejar fuera.
 */
export default function GlobalInvoiceForm({
  branches,
  currentBranchId,
  periodicity: defaultPeriodicity,
}: {
  branches: { id: string; name: string }[];
  currentBranchId: string | null;
  periodicity: GlobalPeriodicity;
}) {
  // Documento de la sucursal actual: no se cambia de sucursal mientras se captura
  useBranchLock(true);
  const router = useRouter();
  const [branchId, setBranchId] = useState(currentBranchId ?? branches[0]?.id ?? "");
  const [periodicity, setPeriodicity] = useState<GlobalPeriodicity>(defaultPeriodicity);
  const [period, setPeriod] = useState(() => suggestedPeriod(defaultPeriodicity));
  const [candidates, setCandidates] = useState<IGlobalCandidate[] | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!branchId || !period.from || !period.to || period.from > period.to) return;
    let active = true;
    fetchGlobalCandidates({ branchId, from: period.from, to: period.to }).then((res) => {
      if (!active) return;
      setCandidates(res.data ?? []);
      setError(res.success ? "" : res.message);
    });
    return () => {
      active = false;
    };
  }, [branchId, period]);

  const changePeriodicity = (value: GlobalPeriodicity) => {
    setPeriodicity(value);
    setPeriod(suggestedPeriod(value));
    setCandidates(null);
    setExcluded([]);
  };
  const changePeriod = (next: { from: string; to: string }) => {
    setPeriod(next);
    setCandidates(null);
    setExcluded([]);
  };

  const included = useMemo(() => (candidates ?? []).filter((order) => !excluded.includes(order.orderId)), [candidates, excluded]);
  const total = included.reduce((sum, order) => sum + order.total, 0);
  // Plazo del SAT: 24 h después del cierre del periodo
  const late = period.to && today() > shift(period.to, 1);

  const submit = async () => {
    setError("");
    if (!branchId) return setError("Elige la sucursal.");
    if (!included.length) return setError("No hay ventas que facturar en el periodo.");
    const res = await withLoading(
      createGlobalInvoice({ branchId, periodicity, from: period.from, to: period.to, excludedOrderIds: excluded, notes: notes.trim() || null }),
      "Creando...",
    );
    if (!res.success || !res.data) return setError(res.message);
    router.push(invoiceHref(res.data.id));
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-base-content/70 text-sm">
        Agrupa las ventas de mostrador del periodo (pedidos marcados &quot;No requiere factura&quot; o del cliente Público en general) en un CFDI a
        XAXX010101000, con un concepto por venta. Las ventas que ya se facturaron a nombre de un cliente no aparecen.
      </p>
      <div className="grid gap-3 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Sucursal *</IconLabel></span>
          <select
            className="select select-sm w-full"
            value={branchId}
            onChange={(event) => {
              setBranchId(event.target.value);
              setCandidates(null);
              setExcluded([]);
            }}
          >
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Periodicidad *</IconLabel></span>
          <select className="select select-sm w-full" value={periodicity} onChange={(event) => changePeriodicity(event.target.value as GlobalPeriodicity)}>
            {Object.entries(GLOBAL_PERIODICITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {value} · {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Desde *</IconLabel></span>
          <input
            type="date"
            className="input input-sm w-full"
            value={period.from}
            max={today()}
            onChange={(event) => changePeriod({ ...period, from: event.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Hasta *</IconLabel></span>
          <input
            type="date"
            className="input input-sm w-full"
            value={period.to}
            max={today()}
            onChange={(event) => changePeriod({ ...period, to: event.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-4">
          <span className="font-medium"><IconLabel>Notas</IconLabel></span>
          <input className="input input-sm w-full" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>
      {late && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          El periodo cerró hace más de 24 horas: el SAT pide emitir la global dentro de las 24 horas siguientes al cierre (regla 2.7.1.21). Puedes emitirla,
          pero queda fuera de plazo.
        </div>
      )}

      {!candidates && !error && <p className="text-base-content/60 text-sm">Cargando ventas...</p>}
      {candidates && !candidates.length && <p className="text-base-content/60 text-sm">No hay ventas de mostrador por facturar en ese periodo y sucursal.</p>}
      {!!candidates?.length && (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th className="w-10">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={!excluded.length}
                    onChange={(event) => setExcluded(event.target.checked ? [] : candidates.map((order) => order.orderId))}
                  />
                </th>
                <th>Venta</th>
                <th>Fecha</th>
                <th>Cliente del pedido</th>
                <th>Forma de pago</th>
                <th className="text-right">Por facturar</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((order) => (
                <tr key={order.orderId} className={excluded.includes(order.orderId) ? "opacity-50" : ""}>
                  <td>
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      checked={!excluded.includes(order.orderId)}
                      onChange={(event) =>
                        setExcluded((current) => (event.target.checked ? current.filter((id) => id !== order.orderId) : [...current, order.orderId]))
                      }
                    />
                  </td>
                  <td className="font-mono">{order.folio}</td>
                  <td>{order.date}</td>
                  <td>{order.client}</td>
                  <td>{order.paymentForm ?? "-"}</td>
                  <td className="text-right tabular-nums">{moneyText(order.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {!!candidates?.length && (
          <span className="text-base-content/70 text-sm">
            {included.length} venta{included.length === 1 ? "" : "s"} · total estimado {moneyText(total)}
          </span>
        )}
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={() => router.back()}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit} disabled={!included.length}>
          Crear borrador
        </button>
      </div>
    </div>
  );
}
