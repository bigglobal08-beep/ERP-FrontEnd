"use client";

import { Ban, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  CANCEL_MOTIVES,
  type BillingActions,
  type CfdiStatus,
  type ICfdiSummary,
} from "@/lib/swSapien/interface";
import {
  cancelCfdiSchema,
  defaultCancelCfdi,
  type CancelCfdiSchemaType,
} from "@/schemas/cancelCfdi.schema";

const statusBadges: Record<CfdiStatus, { label: string; className: string }> = {
  active: { label: "Vigente", className: "badge-success" },
  cancellation_requested: { label: "Cancelación solicitada", className: "badge-warning" },
  cancelled: { label: "Cancelada", className: "badge-neutral" },
};

const formatDateTime = (value: string | null) =>
  value ? new Date(value).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" }) : "—";

// Facturas timbradas con la configuración y su cancelación. Se carga al abrir la pestaña
// y otra vez cuando cambia reloadKey (por ejemplo, después de timbrar una de prueba)
export default function CfdisPanel({
  actions,
  canCancel,
  active,
  reloadKey,
}: {
  actions: Pick<BillingActions, "listCfdis" | "cancelCfdi">;
  canCancel: boolean;
  active: boolean;
  reloadKey: number;
}) {
  const [cfdis, setCfdis] = useState<ICfdiSummary[] | null>(null);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState<ICfdiSummary | null>(null);
  const { listCfdis } = actions;

  const applyResult = useCallback((res: Awaited<ReturnType<typeof listCfdis>>) => {
    if (res.success) {
      setCfdis(res.data ?? []);
      setError("");
    } else {
      setError(res.message);
    }
  }, []);

  // Botón "Actualizar"
  const load = async () => applyResult(await listCfdis());

  useEffect(() => {
    if (!active) return;
    // Si cambia de pestaña antes de que responda, la respuesta vieja se ignora
    let ignore = false;
    listCfdis().then((res) => {
      if (!ignore) applyResult(res);
    });
    return () => {
      ignore = true;
    };
  }, [active, reloadKey, listCfdis, applyResult]);

  if (error) return <StateMessage variant="error" message={error} />;
  if (!cfdis) return <p className="text-base-content/60 py-6 text-center text-sm">Cargando facturas...</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-base-content/60 text-sm">
          Últimas facturas timbradas. Una cancelación solicitada puede tardar en reflejarse en el SAT.
        </p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
          <RefreshCw className="size-4" /> Actualizar
        </button>
      </div>

      {!cfdis.length ? (
        <StateMessage message="Todavía no hay facturas timbradas." />
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Serie-Folio</th>
                <th>Receptor</th>
                <th className="text-right">Total</th>
                <th>Timbrado</th>
                <th>Estatus</th>
                <ConditionalRender cond={canCancel}>
                  <th className="sr-only">Acciones</th>
                </ConditionalRender>
              </tr>
            </thead>
            <tbody>
              {cfdis.map((cfdi) => {
                const badge = statusBadges[cfdi.status];
                return (
                  <tr key={cfdi.uuid}>
                    <td>
                      <p className="font-medium whitespace-nowrap">{`${cfdi.series}-${cfdi.folio}`}</p>
                      <p className="text-base-content/60 text-xs break-all">{cfdi.uuid}</p>
                    </td>
                    <td className="min-w-40">
                      <p>{cfdi.receiver.name}</p>
                      <p className="text-base-content/60 text-xs">{cfdi.receiver.rfc}</p>
                    </td>
                    <td className="text-right whitespace-nowrap">${cfdi.total}</td>
                    <td className="whitespace-nowrap">{formatDateTime(cfdi.stampedAt)}</td>
                    <td>
                      <span className={`badge badge-soft badge-sm whitespace-nowrap ${badge.className}`}>{badge.label}</span>
                      <ConditionalRender cond={!!cfdi.cancellation}>
                        <p className="text-base-content/60 mt-1 text-xs whitespace-nowrap">
                          Motivo {cfdi.cancellation?.motive} · SAT {cfdi.cancellation?.satCode}
                        </p>
                      </ConditionalRender>
                    </td>
                    <ConditionalRender cond={canCancel}>
                      <td className="text-right">
                        <ConditionalRender cond={cfdi.status === "active"}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs text-error"
                            onClick={() => setCancelling(cfdi)}
                          >
                            <Ban className="size-3.5" /> Cancelar
                          </button>
                        </ConditionalRender>
                      </td>
                    </ConditionalRender>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {cancelling && (
        <CancelCfdiDialog
          cfdi={cancelling}
          cancelCfdi={actions.cancelCfdi}
          onClose={() => setCancelling(null)}
          onCancelled={(updated) => {
            setCancelling(null);
            setCfdis((list) => list?.map((item) => (item.uuid === updated.uuid ? updated : item)) ?? null);
          }}
        />
      )}
    </div>
  );
}

function CancelCfdiDialog({
  cfdi,
  cancelCfdi,
  onClose,
  onCancelled,
}: {
  cfdi: ICfdiSummary;
  cancelCfdi: BillingActions["cancelCfdi"];
  onClose: () => void;
  onCancelled: (cfdi: ICfdiSummary) => void;
}) {
  const methods = useZodForm(cancelCfdiSchema, { defaultValues: defaultCancelCfdi });
  const showError = useActionError(methods.setError);
  const motive = useWatch({ control: methods.control, name: "motive" });

  const onSubmit = async (values: CancelCfdiSchemaType) => {
    const confirmed = await modalConfirm(
      `Se solicitará al SAT cancelar la factura ${cfdi.series}-${cfdi.folio}. Esta acción no se puede deshacer.`,
      { title: "¿Cancelar factura?" },
    );
    if (!confirmed) return false;

    const res = await withLoading(
      cancelCfdi(cfdi.uuid, { motive: values.motive, substitution: values.substitution || undefined }),
      "Solicitando cancelación...",
    );
    if (!res.success || !res.data) {
      await showError(res);
      return false;
    }
    onCancelled(res.data);
    await modalSuccess(res.message);
  };

  return (
    <FormDialog title={`Cancelar ${cfdi.series}-${cfdi.folio}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <p className="text-base-content/60 mb-2 text-sm break-all">UUID {cfdi.uuid}</p>
        <FieldSelect<CancelCfdiSchemaType> name="motive" label="Motivo de cancelación *" options={CANCEL_MOTIVES} />
        <ConditionalRender cond={motive === "01"}>
          <FieldText<CancelCfdiSchemaType>
            name="substitution"
            label="UUID de la factura que la sustituye *"
            hint="Con motivo 01 primero se timbra la factura correcta y luego se cancela esta"
          />
        </ConditionalRender>
        <button type="submit" className="btn btn-error btn-sm mt-2">
          Solicitar cancelación
        </button>
      </FormLayout>
    </FormDialog>
  );
}
