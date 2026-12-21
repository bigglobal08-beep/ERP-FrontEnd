"use client";

import ListLayout, { ListBody } from "@/components/ui/list/ListLayout";
import { Building2, Clock, MapPin, Phone, User } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListToolbar from "@/components/ui/list/ListToolbar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { CardsSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { branchRoleLabel, branchSupplyLabel, type IBranch, type ITenantUserOption } from "@/lib/branches/interface";
import { BRANCHES_PATH, newBranchHref } from "@/lib/branches/routes";
import { timezoneLabel, timezoneShortLabel } from "@/lib/adminEmployees/interface";
import { listHref } from "@/lib/listParams";

const CARDS_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4";

/** Sucursales en tarjetas (catálogo chico: sin paginar, sin tabla ni importación). La Matriz primero. */
export default function BranchesList({
  branches,
  users,
  canCreate,
}: {
  branches: IBranch[];
  users: ITenantUserOption[];
  canCreate: boolean;
}) {
  const searchParams = useSearchParams();
  const byId = new Map(branches.map((branch) => [branch.id, branch]));
  const userById = new Map(users.map((user) => [user.id, user]));

  return (
    <PendingNavigationRoot>
      <ListLayout>
      <PageTitle title="Sucursales" />
      <ListToolbar createLabel="Nueva" createHref={canCreate ? newBranchHref : undefined} searchPlaceholder="Buscar por nombre, código o ciudad..." />

      <ListBody>
      <PendingSwap skeleton={<CardsSkeleton count={6} gridClassName={CARDS_GRID} />}>
        {!branches.length ? (
          <StateMessage message="No se encontraron sucursales." />
        ) : (
          <div className={CARDS_GRID}>
            {branches.map((branch) => {
              const source = branch.supplyBranchId ? byId.get(branch.supplyBranchId) : null;
              const responsible = branch.responsibleUserId ? userById.get(branch.responsibleUserId) : null;
              const place = [branch.address?.city, branch.address?.state].filter(Boolean).join(", ");
              return (
                <Link
                  key={branch.id}
                  href={listHref(BRANCHES_PATH, searchParams, { id: branch.id })}
                  className="card card-border bg-base-100 group shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="card-body gap-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate font-semibold group-hover:underline" title={branch.name}>
                          {branch.name}
                        </h2>
                        <p className="text-base-content/60 text-xs">
                          {branch.code} · {branchRoleLabel(branch.role)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap justify-end gap-1">
                        {branch.isMain && <span className="badge badge-neutral badge-sm">Matriz</span>}
                        {/* Zona propia (sin ella usa la de la empresa) */}
                        {branch.timezone && (
                          <span className="badge badge-ghost badge-sm gap-1" title={`Zona horaria: ${timezoneLabel(branch.timezone)}`}>
                            <Clock className="size-3" aria-hidden="true" />
                            {timezoneShortLabel(branch.timezone)}
                          </span>
                        )}
                        <StatusBadge active={branch.active} feminine />
                      </div>
                    </div>
                    <ul className="text-base-content/70 flex flex-col gap-1 text-sm">
                      <li className="flex items-center gap-2">
                        <MapPin className="size-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{place || "Sin domicilio"}</span>
                      </li>
                      {responsible && (
                        <li className="flex items-center gap-2">
                          <User className="size-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{responsible.name}</span>
                        </li>
                      )}
                      {branch.phone && (
                        <li className="flex items-center gap-2">
                          <Phone className="size-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{branch.phone}</span>
                        </li>
                      )}
                      <li className="flex items-center gap-2">
                        <Building2 className="size-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {branchSupplyLabel(branch.supplyMode)}
                          {source ? ` · de ${source.name}` : ""}
                        </span>
                      </li>
                    </ul>
                    <p className="text-base-content/50 mt-auto pt-1 text-xs">CP de expedición {branch.expeditionZipCode ?? "sin capturar"}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </PendingSwap>
      </ListBody>
      </ListLayout>
    </PendingNavigationRoot>
  );
}
