import { DEVICE_STATUS_BADGE, DEVICE_STATUS_LABELS, type DeviceStatus } from "@/lib/adminEmployees/devices";

/** Verde activo, gris inactivo, ámbar en reparación, rojo baja. */
export default function DeviceStatusBadge({ status }: { status: DeviceStatus }) {
  return (
    <span className={`badge badge-soft badge-sm whitespace-nowrap ${DEVICE_STATUS_BADGE[status]}`}>
      {DEVICE_STATUS_LABELS[status]}
    </span>
  );
}
