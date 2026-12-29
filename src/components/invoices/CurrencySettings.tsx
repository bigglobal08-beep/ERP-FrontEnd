"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveCurrencySettings, saveExchangeRate, syncBanxico } from "@/app/actions/currency-actions";
import IconLabel from "@/components/ui/IconLabel";
import { modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { rateText, type IExchangeRates } from "@/lib/currency";

const todayMx = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

/**
 * Moneda: vender y facturar en dólares, de dónde sale el tipo de cambio (captura o Banxico, el publicado en el DOF) y
 * si un documento puede llevar otro. Abajo, el tipo de cambio de hoy, la captura y los últimos guardados.
 */
export default function CurrencySettings({ data, canEdit }: { data: IExchangeRates; canEdit: boolean }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(data.settings.enabled);
  const [source, setSource] = useState(data.settings.source);
  const [token, setToken] = useState("");
  const [allowOverride, setAllowOverride] = useState(data.settings.allowOverride);
  const [date, setDate] = useState(todayMx());
  const [rate, setRate] = useState("");
  const [error, setError] = useState("");

  const save = async () => {
    setError("");
    const res = await withLoading(
      saveCurrencySettings({ enabled, source, allowOverride, ...(token.trim() && { banxicoToken: token.trim() }) }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    setToken("");
    await modalSuccess(res.message);
    router.refresh();
  };
  const capture = async () => {
    if (!(Number(rate) > 0)) return setError("Escribe el tipo de cambio.");
    setError("");
    const res = await withLoading(saveExchangeRate(date, Number(rate)), "Guardando...");
    if (!res.success) return setError(res.message);
    setRate("");
    router.refresh();
  };
  const sync = async () => {
    const res = await withLoading(syncBanxico(), "Consultando a Banxico...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Moneda y tipo de cambio</h2>
      <p className="text-base-content/70 text-sm">
        Para vender y facturar en dólares. El tipo de cambio de cada día se captura o se toma de Banxico (el FIX publicado en el DOF, el que pide el SAT). Un
        día sin tipo de cambio (fin de semana) usa el último anterior.
      </p>
      <div className="grid gap-3 md:grid-cols-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="toggle toggle-sm" disabled={!canEdit} checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
          Vender y facturar también en dólares
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Tipo de cambio</IconLabel></span>
          <select
            className="select select-sm w-full"
            disabled={!canEdit}
            value={source}
            onChange={(event) => setSource(event.target.value as "manual" | "banxico")}
          >
            <option value="manual">Se captura cada día</option>
            <option value="banxico">Banxico (DOF), automático</option>
          </select>
        </label>
        {source === "banxico" && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Token del SIE de Banxico{data.settings.hasBanxicoToken ? " (guardado)" : " *"}</span>
            <input
              type="password"
              className="input input-sm w-full"
              disabled={!canEdit}
              autoComplete="off"
              placeholder={data.settings.hasBanxicoToken ? "Escribe para cambiarlo" : "Se pide gratis en banxico.org.mx"}
              value={token}
              onChange={(event) => setToken(event.target.value)}
            />
          </label>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            disabled={!canEdit}
            checked={allowOverride}
            onChange={(event) => setAllowOverride(event.target.checked)}
          />
          Permitir otro tipo de cambio en el documento
        </label>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <button type="button" className="btn btn-primary btn-sm" onClick={save}>
            Guardar configuración de moneda
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-3 text-sm">
        <div className="mr-4">
          <span className="text-base-content/70">Tipo de cambio de hoy: </span>
          {data.today ? (
            <span className="font-semibold tabular-nums">
              {rateText(data.today.rate)}{" "}
              <span className="text-base-content/60 font-normal">
                ({data.today.date}
                {data.today.source === "banxico" ? ", Banxico" : ""})
              </span>
            </span>
          ) : (
            <span className="text-warning">sin capturar</span>
          )}
        </div>
        {canEdit && (
          <>
            <label className="flex flex-col gap-1">
              <span className="font-medium"><IconLabel>Día</IconLabel></span>
              <input type="date" className="input input-sm" max={todayMx()} value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label
              className="flex flex-col gap-1"
              title="En la página de tipos de cambio de Banxico, la columna «Para pagos» de ese día (el FIX publicado en el DOF el día hábil anterior)"
            >
              <span className="font-medium">Pesos por dólar («Para pagos»)</span>
              <input
                type="number"
                className="input input-sm w-32 text-right"
                min={0}
                step="0.0001"
                value={rate}
                onChange={(event) => setRate(event.target.value)}
              />
            </label>
            <button type="button" className="btn btn-sm" onClick={capture}>
              Guardar tipo de cambio
            </button>
            {data.settings.source === "banxico" && data.settings.hasBanxicoToken && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={sync}>
                <RefreshCw className="size-4" />
                Traer de Banxico
              </button>
            )}
          </>
        )}
      </div>
      {error && <p className="text-error text-sm">{error}</p>}
      {!!data.rates.length && (
        <div className="max-h-56 overflow-y-auto">
          <table className="table table-xs w-auto">
            <thead>
              <tr>
                <th>Día</th>
                <th className="text-right">Pesos por dólar</th>
                <th>Origen</th>
              </tr>
            </thead>
            <tbody>
              {data.rates.map((item) => (
                <tr key={item.date}>
                  <td>{item.date}</td>
                  <td className="text-right tabular-nums">{rateText(item.rate)}</td>
                  <td>{item.source === "banxico" ? "Banxico" : "Capturado"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
