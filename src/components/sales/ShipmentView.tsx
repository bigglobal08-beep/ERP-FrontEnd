"use client";

import { CheckCircle2, ClipboardCheck, PackageCheck, PackageX, Truck, Ban, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchSaleStockKeepers, shipmentStep } from "@/app/actions/sales-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { SHIPMENT_STEP_LABELS, type IShipment, type IStockKeeperOption, type ShipmentOperations, type ShipmentStatus } from "@/lib/sales/interface";
import { SALE_ORDERS_PATH, SALE_RETURNS_PATH } from "@/lib/sales/routes";
import ReturnDialog from "./ReturnDialog";
import SaleAuditButton from "./SaleAuditButton";

type Step = "check" | "reject" | "ready" | "ship" | "deliver" | "fail";

const dateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Mexico_City",
      }).format(new Date(value))
    : null;

// Qué pide cada etapa: almacenista con su etiqueta y campos extra
const STEP_INFO: Record<Step, { title: string; keeper: string; keeperField: string; button: string }> = {
  check: { title: "Revisar lo surtido", keeper: "Revisó", keeperField: "checkerId", button: "Revisado" },
  reject: { title: "Rechazar el surtido", keeper: "Revisó", keeperField: "checkerId", button: "Rechazar" },
  ready: { title: "Listo para recoger", keeper: "Preparó", keeperField: "keeperId", button: "Listo" },
  ship: { title: "Embarcar", keeper: "Embarcó", keeperField: "shipperId", button: "Embarcar" },
  deliver: { title: "Entregar al cliente", keeper: "Entregó", keeperField: "delivererId", button: "Entregado" },
  fail: { title: "No entregado", keeper: "Recibió de regreso", keeperField: "keeperId", button: "No entregado" },
};

/** Diálogo de una etapa: almacenista (obligatorio) y lo que pide (motivo, chofer, paquetería, quién recibe). */
function StepDialog({
  shipment,
  step,
  onDone,
  onClose,
}: {
  shipment: IShipment;
  step: Step;
  onDone: (body: Record<string, string | null>) => void;
  onClose: () => void;
}) {
  const info = STEP_INFO[step];
  const kind = shipment.shippingMethod?.kind;
  const [keepers, setKeepers] = useState<IStockKeeperOption[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  useEffect(() => {
    fetchSaleStockKeepers(shipment.branchId).then((res) => setKeepers(res.data ?? []));
  }, [shipment.branchId]);
  // Entrega propia y paquetería: entregó el chofer o la paquetería del embarque (no se pide almacenista)
  const keeperOptional = step === "deliver" && shipment.exitsAt === "shipped";
  const set = (key: string, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const input = (key: string, label: string, required = false) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">
        {label}
        {required ? " *" : ""}
      </span>
      <input className="input input-sm w-full" maxLength={120} value={values[key] ?? ""} onChange={(event) => set(key, event.target.value)} />
    </label>
  );
  const submit = () => {
    setError("");
    if (!values.keeper && !keeperOptional) return setError(`Elige quién ${info.keeper.toLowerCase()}.`);
    if ((step === "reject" || step === "fail") && (values.reason ?? "").trim().length < 3) return setError("Escribe el motivo.");
    if (step === "deliver" && (values.receivedByName ?? "").trim().length < 2) return setError("Escribe quién recibió.");
    if (step === "ship" && kind === "own_delivery" && !values.driver?.trim()) return setError("Indica el chofer.");
    if (step === "ship" && kind === "carrier" && !values.carrier?.trim()) return setError("Indica la paquetería.");
    const { keeper, ...rest } = values;
    onDone({ ...(keeper && { [info.keeperField]: keeper }), ...Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, value.trim() || null])) });
  };
  return (
    <FormDialog title={`${info.title} · ${shipment.folio}`} onClose={onClose}>
      <div className="mb-4 grid gap-3">
        {step === "check" && shipment.pickedBy && <p className="text-base-content/70 text-sm">Surtió {shipment.pickedBy}: revisa otro almacenista.</p>}
        {step === "ship" && <p className="text-base-content/70 text-sm">Al embarcar sale del almacén (salida por venta) y queda por entregar.</p>}
        {step === "fail" && (
          <p className="text-base-content/70 text-sm">
            La mercancía regresa a Embarque y el envío vuelve a Revisado: se reintenta o se rechaza para regresarla a su ubicación.
          </p>
        )}
        {step === "deliver" && shipment.exitsAt === "delivered" && (
          <p className="text-base-content/70 text-sm">Al entregar sale del almacén (salida por venta).</p>
        )}
        {keeperOptional ? (
          <p className="text-sm">
            <span className="text-base-content/60">Entregó: </span>
            {shipment.driver ? `chofer ${shipment.driver}` : shipment.carrier ? `paquetería ${shipment.carrier}` : "-"}
            {shipment.vehicle ? ` · ${shipment.vehicle}` : ""}
            {shipment.trackingNumber ? ` · guía ${shipment.trackingNumber}` : ""}
          </p>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">{info.keeper} *</span>
            <select className="select select-sm w-full" value={values.keeper ?? ""} onChange={(event) => set("keeper", event.target.value)}>
              <option value="">Elige</option>
              {keepers.map((keeper) => (
                <option key={keeper.id} value={keeper.id}>
                  {keeper.name}
                  {keeper.position ? ` · ${keeper.position}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {(step === "reject" || step === "fail") && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Motivo *</span>
            <textarea
              className="textarea textarea-sm w-full"
              rows={2}
              maxLength={300}
              value={values.reason ?? ""}
              onChange={(event) => set("reason", event.target.value)}
            />
          </label>
        )}
        {step === "ship" && kind === "own_delivery" && (
          <>
            {input("driver", "Chofer", true)}
            {input("vehicle", "Unidad")}
          </>
        )}
        {step === "ship" && kind === "carrier" && (
          <>
            {input("carrier", "Paquetería", true)}
            {input("trackingNumber", "Guía")}
          </>
        )}
        {step === "deliver" && input("receivedByName", "Recibió (nombre)", true)}
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className={`btn btn-sm ${step === "reject" || step === "fail" ? "btn-error" : "btn-primary"}`} onClick={submit}>
          {info.button}
        </button>
      </div>
    </FormDialog>
  );
}

/** Ficha del envío: barra de etapas según la forma de envío, lo surtido y quién hizo cada etapa y cuándo. */
export default function ShipmentView({ shipment, can }: { shipment: IShipment; can: ShipmentOperations }) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [returning, setReturning] = useState(false);
  const index = shipment.steps.indexOf(shipment.status);
  const next = index >= 0 ? shipment.steps[index + 1] : undefined;
  const nextStep: Step | null =
    next === "checked" ? "check" : next === "ready" ? "ready" : next === "shipped" ? "ship" : next === "delivered" ? "deliver" : null;
  const canNext = nextStep !== null && can[nextStep];
  const canReject = ["picked", "checked", "ready"].includes(shipment.status) && can.check;
  const canFail = shipment.status === "shipped" && can.fail;
  const canReturn = shipment.status === "delivered" && can.createReturn && shipment.lines.some((line) => line.quantity - line.returnedQuantity > 0);
  const hasReturns = shipment.lines.some((line) => line.returnedQuantity > 0);

  const run = async (body: Record<string, string | null>) => {
    if (!step) return;
    const current = step;
    setStep(null);
    const res = await withLoading(shipmentStep(shipment.id, current, body), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const people: { status: ShipmentStatus; by: string | null; at: string | null; extra?: string | null }[] = [
    { status: "picked", by: shipment.pickedBy, at: shipment.pickedAt },
    { status: "checked", by: shipment.checkedBy, at: shipment.checkedAt },
    { status: "ready", by: shipment.readyBy, at: shipment.readyAt },
    {
      status: "shipped",
      by: shipment.shippedBy,
      at: shipment.shippedAt,
      extra:
        [shipment.driver && `chofer ${shipment.driver}`, shipment.vehicle, shipment.carrier, shipment.trackingNumber && `guía ${shipment.trackingNumber}`]
          .filter(Boolean)
          .join(" · ") || null,
    },
    {
      status: "delivered",
      by: shipment.deliveredBy ?? (shipment.driver ? `chofer ${shipment.driver}` : shipment.carrier ? `paquetería ${shipment.carrier}` : null),
      at: shipment.deliveredAt,
      extra: shipment.receivedByName ? `recibió ${shipment.receivedByName}` : null,
    },
  ];
  const icon = { check: ClipboardCheck, ready: PackageCheck, ship: Truck, deliver: CheckCircle2 } as const;
  const NextIcon = nextStep ? icon[nextStep as keyof typeof icon] : CheckCircle2;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <ul className="steps steps-horizontal min-w-0 flex-1 text-xs">
          {shipment.steps.map((item, itemIndex) => (
            <li key={item} className={`step ${shipment.status !== "rejected" && itemIndex <= index ? "step-primary" : ""}`}>
              {SHIPMENT_STEP_LABELS[item]}
            </li>
          ))}
        </ul>
        {canReject && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setStep("reject")}>
            <PackageX className="size-4" />
            Rechazar
          </button>
        )}
        <SaleAuditButton orderId={shipment.orderId} orderFolio={shipment.orderFolio} />
        {canFail && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setStep("fail")}>
            <Ban className="size-4" />
            No entregado
          </button>
        )}
        {canReturn && (
          <button type="button" className="btn btn-sm" onClick={() => setReturning(true)}>
            <Undo2 className="size-4" />
            Devolución del cliente
          </button>
        )}
        {canNext && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setStep(nextStep)}>
            <NextIcon className="size-4" />
            {STEP_INFO[nextStep!].title}
          </button>
        )}
      </div>

      {shipment.status === "rejected" && (
        <div role="alert" className="alert alert-error alert-soft mb-3 text-sm">
          Rechazado por {shipment.rejectedBy ?? "-"} ({dateTime(shipment.rejectedAt)}): {shipment.rejectReason}. Regresó a su ubicación y el pedido vuelve a Por
          surtir.
        </div>
      )}

      {shipment.failedDeliveries.map((item) => (
        <div key={item.returnDocumentId} role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          No entregado ({dateTime(item.at)}): {item.reason}. Embarcó {item.shippedBy ?? "-"}
          {item.driver ? ` · chofer ${item.driver}` : ""}
          {item.carrier ? ` · ${item.carrier}` : ""}
          {item.trackingNumber ? ` · guía ${item.trackingNumber}` : ""}; recibió de regreso {item.keeper}.
        </div>
      ))}
      {shipment.returnIds.length > 0 && (
        <div role="alert" className="alert alert-info alert-soft mb-3 text-sm">
          El cliente devolvió parte de este envío.{" "}
          <Link href={`${SALE_RETURNS_PATH}?shipmentId=${encodeURIComponent(shipment.id)}`} className="link">
            Ver devoluciones ({shipment.returnIds.length})
          </Link>
        </div>
      )}

      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-base-content/60">Pedido</dt>
          <dd>
            <Link href={`${SALE_ORDERS_PATH}?id=${encodeURIComponent(shipment.orderId)}`} className="link font-mono">
              {shipment.orderFolio}
            </Link>
          </dd>
          <dt className="text-base-content/60">Cliente</dt>
          <dd>{shipment.client.name}</dd>
          <dt className="text-base-content/60">Forma de envío</dt>
          <dd>{shipment.shippingMethod?.name ?? "Mostrador"}</dd>
          {shipment.deliveryAddress && (
            <>
              <dt className="text-base-content/60">Entregar en</dt>
              <dd>
                {shipment.deliveryAddress.alias}:{" "}
                {[shipment.deliveryAddress.address.street, shipment.deliveryAddress.address.exteriorNumber, shipment.deliveryAddress.address.city]
                  .filter(Boolean)
                  .join(", ")}
                {shipment.deliveryAddress.receiver && <span className="text-base-content/60"> · recibe {shipment.deliveryAddress.receiver}</span>}
              </dd>
            </>
          )}
          {shipment.notes && (
            <>
              <dt className="text-base-content/60">Notas</dt>
              <dd>{shipment.notes}</dd>
            </>
          )}
        </dl>
        <ul className="timeline timeline-vertical timeline-compact text-sm">
          {people
            .filter((item) => shipment.steps.includes(item.status))
            .map((item) => (
              <li key={item.status}>
                <div className={`timeline-middle ${item.at ? "text-primary" : "text-base-content/30"}`}>●</div>
                <div className="timeline-end mb-2">
                  <span className="font-medium">{SHIPMENT_STEP_LABELS[item.status]}</span>
                  {item.at ? (
                    <span className="text-base-content/70">
                      {" "}
                      · {item.by ?? "-"} · {dateTime(item.at)}
                      {item.extra ? ` · ${item.extra}` : ""}
                    </span>
                  ) : (
                    <span className="text-base-content/40"> · pendiente</span>
                  )}
                </div>
              </li>
            ))}
        </ul>
      </div>

      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th className="w-10 text-right">#</th>
              <th>SKU</th>
              <th>Producto</th>
              <th>De</th>
              <th>Lote / series</th>
              <th className="text-right">Cantidad</th>
              {hasReturns && <th className="text-right">Devuelto</th>}
            </tr>
          </thead>
          <tbody>
            {shipment.lines.map((line) => (
              <tr key={line.id}>
                <td className="text-base-content/60 text-right tabular-nums">{line.lineNumber ?? "-"}</td>
                <td className="font-mono text-xs">{line.sku ?? "-"}</td>
                <td>{line.description}</td>
                <td className="text-sm">{line.fromLocation ?? "-"}</td>
                <td className="text-xs">{line.lotName ?? (line.serials.length ? line.serials.join(", ") : "-")}</td>
                <td className="text-right tabular-nums">{line.quantity}</td>
                {hasReturns && <td className="text-right tabular-nums">{line.returnedQuantity || "-"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {step && <StepDialog shipment={shipment} step={step} onDone={run} onClose={() => setStep(null)} />}
      {returning && <ReturnDialog shipment={shipment} onDone={() => router.refresh()} onClose={() => setReturning(false)} />}
    </>
  );
}
