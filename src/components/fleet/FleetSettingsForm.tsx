"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveFleetSettings } from "@/app/actions/fleet-actions";
import IconLabel from "@/components/ui/IconLabel";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import type { FleetKind, IFleetSettings } from "@/lib/fleet/interface";

const PREFIX_LABELS: Record<FleetKind, string> = { vehicles: "Vehículos", trailers: "Remolques", drivers: "Choferes" };

/** Configuración de Flota: aviso de vencimientos, qué hacer con documentos vencidos y códigos automáticos. */
export default function FleetSettingsForm({ settings, canEdit }: { settings: IFleetSettings; canEdit: boolean }) {
  const router = useRouter();
  const [days, setDays] = useState(String(settings.expiryWarningDays));
  const [policy, setPolicy] = useState(settings.expiredPolicy);
  const [autoCode, setAutoCode] = useState(settings.autoCode);
  const [prefixes, setPrefixes] = useState(settings.prefixes);
  const [error, setError] = useState("");

  const save = async () => {
    setError("");
    const warning = Number(days);
    if (!Number.isInteger(warning) || warning < 0 || warning > 365) return setError("Los días de aviso van de 0 a 365.");
    if (Object.values(prefixes).some((value) => !/^[A-Z0-9]{1,6}$/.test(value))) return setError("Los prefijos son de 1 a 6 letras o números.");
    const res = await withLoading(saveFleetSettings({ expiryWarningDays: warning, expiredPolicy: policy, autoCode, prefixes }), "Guardando...");
    if (!res.success) return setError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Vencimientos</h2>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Avisar con cuántos días de anticipación</IconLabel></span>
          <input
            type="number"
            className="input input-sm w-32 text-right"
            min={0}
            max={365}
            disabled={!canEdit}
            value={days}
            onChange={(event) => setDays(event.target.value)}
          />
          <span className="text-base-content/60 text-xs">Pólizas, verificación y licencias aparecen como «vence pronto» dentro de este plazo.</span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Con la póliza o la licencia vencida, al hacer la Carta Porte</IconLabel></span>
          <select
            className="select select-sm w-80"
            disabled={!canEdit}
            value={policy}
            onChange={(event) => setPolicy(event.target.value as IFleetSettings["expiredPolicy"])}
          >
            <option value="block">Bloquear (no deja emitirla)</option>
            <option value="warn">Solo avisar</option>
          </select>
        </label>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Códigos</h2>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="toggle toggle-sm" disabled={!canEdit} checked={autoCode} onChange={(event) => setAutoCode(event.target.checked)} />
          Código automático cuando se deja vacío (prefijo y consecutivo, ej. VEH-00001)
        </label>
        <div className="flex flex-wrap gap-3">
          {(Object.keys(PREFIX_LABELS) as FleetKind[]).map((kind) => (
            <label key={kind} className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Prefijo de {PREFIX_LABELS[kind].toLowerCase()}</span>
              <input
                className="input input-sm w-28 font-mono uppercase"
                maxLength={6}
                disabled={!canEdit || !autoCode}
                value={prefixes[kind]}
                onChange={(event) => setPrefixes((current) => ({ ...current, [kind]: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") }))}
              />
            </label>
          ))}
        </div>
      </section>
      {canEdit && (
        <div className="flex items-center justify-end gap-3">
          {error && <span className="text-error text-sm">{error}</span>}
          <button type="button" className="btn btn-primary btn-sm" onClick={save}>
            Guardar
          </button>
        </div>
      )}
    </div>
  );
}
