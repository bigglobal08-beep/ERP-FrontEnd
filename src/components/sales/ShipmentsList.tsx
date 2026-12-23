import RelationBadges from "@/components/ui/documents/RelationBadges";
import Link from "next/link";
import SortableHeader from "@/components/ui/list/SortableHeader";
import StateMessage from "@/components/ui/StateMessage";
import { SHIPMENT_STATUS_BADGE, SHIPMENT_STATUS_LABELS, type IShipment } from "@/lib/sales/interface";
import { shipmentHref } from "@/lib/sales/routes";
import SaleAuditButton from "./SaleAuditButton";

const dateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(
        new Date(value),
      )
    : "-";

/** Envíos: etapa actual, forma de envío y cuándo se surtió. */
export default function ShipmentsList({ shipments }: { shipments: IShipment[] }) {
  if (!shipments.length) return <StateMessage message="Sin envíos." />;
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <SortableHeader field="folio" label="Envío" />
            <SortableHeader field="order" label="Pedido" />
            <SortableHeader field="client" label="Cliente" />
            <th>Forma de envío</th>
            <SortableHeader field="pickedAt" label="Surtido" />
            <th>Surtió</th>
            <SortableHeader field="status" label="Etapa" />
            <th className="w-10" />
          </tr>
        </thead>
        <tbody>
          {shipments.map((shipment) => (
            <tr key={shipment.id} className="hover:bg-base-200">
              <td>
                <Link href={shipmentHref(shipment.id)} className="link link-hover font-mono text-sm">
                  {shipment.folio}
                </Link>
              </td>
              <td className="font-mono text-xs">{shipment.orderFolio}</td>
              <td className="font-medium">{shipment.client.name}</td>
              <td className="text-sm">{shipment.shippingMethod?.name ?? "Mostrador"}</td>
              <td className="text-sm whitespace-nowrap">{dateTime(shipment.pickedAt)}</td>
              <td className="text-sm">{shipment.pickedBy ?? "-"}</td>
              <td>
                <div className="flex flex-wrap items-center gap-1">
                  <span className={`badge badge-soft badge-sm ${SHIPMENT_STATUS_BADGE[shipment.status]}`}>{SHIPMENT_STATUS_LABELS[shipment.status]}</span>
                  {shipment.failedDeliveries.length > 0 && (
                    <span className="badge badge-warning badge-soft badge-sm" title={shipment.failedDeliveries.map((item) => item.reason).join(" · ")}>
                      No entregado{shipment.failedDeliveries.length > 1 ? ` ×${shipment.failedDeliveries.length}` : ""}
                    </span>
                  )}
                  <RelationBadges relations={shipment.relations} />
                </div>
              </td>
              <td>
                <SaleAuditButton orderId={shipment.orderId} orderFolio={shipment.orderFolio} iconOnly />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
