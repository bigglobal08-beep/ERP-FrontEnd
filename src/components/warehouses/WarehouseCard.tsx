import { Building2, MapPin, User } from "lucide-react";
import Link from "next/link";
import StatusBadge from "@/components/ui/StatusBadge";
import { warehouseTypeLabel, type IWarehouse } from "@/lib/warehouses/interface";

export const WAREHOUSE_CARDS_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";

/** Tarjeta de un almacén (lista de Almacenes y ficha de la sucursal). */
export default function WarehouseCard({
  warehouse,
  href,
  responsibleName,
  showBranch = true,
}: {
  warehouse: IWarehouse;
  href: string;
  responsibleName?: string | null;
  showBranch?: boolean;
}) {
  const place = [warehouse.address?.city, warehouse.address?.state].filter(Boolean).join(", ");
  return (
    <Link href={href} className="card card-border bg-base-100 group shadow-sm transition-shadow hover:shadow-md">
      <div className="card-body gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-semibold group-hover:underline" title={warehouse.name}>
              {warehouse.name}
            </h2>
            <p className="text-base-content/60 text-xs">
              {warehouse.code} · {warehouseTypeLabel(warehouse.type)}
            </p>
          </div>
          <StatusBadge active={warehouse.active} />
        </div>
        <ul className="text-base-content/70 flex flex-col gap-1 text-sm">
          {showBranch && (
            <li className="flex items-center gap-2">
              <Building2 className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{warehouse.branchName ?? "Sucursal"}</span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{place || "Sin domicilio"}</span>
          </li>
          {responsibleName && (
            <li className="flex items-center gap-2">
              <User className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{responsibleName}</span>
            </li>
          )}
        </ul>
      </div>
    </Link>
  );
}
