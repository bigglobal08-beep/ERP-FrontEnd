"use client";

import { useSearchParams } from "next/navigation";
import ListLayout, { ListBody } from "@/components/ui/list/ListLayout";
import ListToolbar from "@/components/ui/list/ListToolbar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { CardsSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import type { ITenantUserOption } from "@/lib/branches/interface";
import { listHref } from "@/lib/listParams";
import type { IWarehouse } from "@/lib/warehouses/interface";
import { WAREHOUSES_PATH, newWarehouseHref } from "@/lib/warehouses/routes";
import WarehouseCard, { WAREHOUSE_CARDS_GRID } from "./WarehouseCard";

/** Almacenes en tarjetas (catálogo chico: sin paginar, sin tabla ni importación; búsqueda básica por nombre o código). */
export default function WarehousesList({
  warehouses,
  users,
  canCreate,
}: {
  warehouses: IWarehouse[];
  users: ITenantUserOption[];
  canCreate: boolean;
}) {
  const searchParams = useSearchParams();
  const userById = new Map(users.map((user) => [user.id, user]));

  return (
    <PendingNavigationRoot>
      <ListLayout>
        <PageTitle title="Almacenes" />
        <ListToolbar createLabel="Nuevo" createHref={canCreate ? newWarehouseHref() : undefined} searchPlaceholder="Buscar por nombre o código..." />
        <ListBody>
          <PendingSwap skeleton={<CardsSkeleton count={6} gridClassName={WAREHOUSE_CARDS_GRID} />}>
            {!warehouses.length ? (
              <StateMessage message="No se encontraron almacenes." />
            ) : (
              <div className={WAREHOUSE_CARDS_GRID}>
                {warehouses.map((warehouse) => (
                  <WarehouseCard
                    key={warehouse.id}
                    warehouse={warehouse}
                    href={listHref(WAREHOUSES_PATH, searchParams, { id: warehouse.id })}
                    responsibleName={warehouse.responsibleUserId ? userById.get(warehouse.responsibleUserId)?.name : null}
                  />
                ))}
              </div>
            )}
          </PendingSwap>
        </ListBody>
      </ListLayout>
    </PendingNavigationRoot>
  );
}
