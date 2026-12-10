import { Plus } from "lucide-react";
import Link from "next/link";
import type { ITenantUserOption } from "@/lib/branches/interface";
import type { IWarehouse } from "@/lib/warehouses/interface";
import { newWarehouseHref, warehouseHref } from "@/lib/warehouses/routes";
import WarehouseCard, { WAREHOUSE_CARDS_GRID } from "./WarehouseCard";

/** Almacenes de una sucursal (pestaña Almacenes de su ficha), con el acceso para crear uno ya ligado a ella. */
export default function BranchWarehouses({
  branchId,
  branchActive,
  warehouses,
  users,
  canCreate,
}: {
  branchId: string;
  branchActive: boolean;
  warehouses: IWarehouse[];
  users: ITenantUserOption[];
  canCreate: boolean;
}) {
  const userById = new Map(users.map((user) => [user.id, user]));
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-base-content/60 text-sm">
            {warehouses.length ? `${warehouses.length} ${warehouses.length === 1 ? "almacén" : "almacenes"} en esta sucursal` : "Esta sucursal aún no tiene almacenes."}
          </p>
        </div>
        {canCreate && branchActive && (
          <Link href={newWarehouseHref(branchId)} className="btn btn-primary btn-sm">
            <Plus className="size-4" />
            Nuevo almacén
          </Link>
        )}
      </div>
      {!!warehouses.length && (
        <div className={WAREHOUSE_CARDS_GRID}>
          {warehouses.map((warehouse) => (
            <WarehouseCard
              key={warehouse.id}
              warehouse={warehouse}
              href={warehouseHref(warehouse.id)}
              showBranch={false}
              responsibleName={warehouse.responsibleUserId ? userById.get(warehouse.responsibleUserId)?.name : null}
            />
          ))}
        </div>
      )}
    </section>
  );
}
