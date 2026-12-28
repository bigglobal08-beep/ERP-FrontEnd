"use client";

import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListToolbar from "@/components/ui/list/ListToolbar";
import { PendingNavigationRoot, PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import PersonAvatar from "@/components/ui/PersonAvatar";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import type { IBranch } from "@/lib/branches/interface";
import { listHref } from "@/lib/listParams";
import type { ITenantUser } from "@/lib/tenantUsers/interface";
import { newTenantUserHref, TENANT_USERS_PATH } from "@/lib/tenantUsers/routes";

const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

/** Usuarios de la empresa en tabla simple (son pocos: sin paginar, sin importación ni acciones en lote). */
export default function TenantUsersList({
  users,
  branches,
  withBranches,
  canCreate,
}: {
  users: ITenantUser[];
  branches: IBranch[];
  // La empresa tiene Sucursales: se muestra la columna
  withBranches: boolean;
  // Puede dar de alta usuarios
  canCreate: boolean;
}) {
  const searchParams = useSearchParams();
  const branchName = new Map(branches.map((branch) => [branch.id, branch.code]));
  const columns = withBranches ? 7 : 6;

  return (
    <PendingNavigationRoot>
      <ListLayout>
      <PageTitle title="Usuarios" />
      <ListToolbar createLabel="Nuevo" createHref={canCreate ? newTenantUserHref : undefined} searchPlaceholder="Buscar por nombre, correo o puesto..." />
      <ListBody>
      <PendingSwap skeleton={<TableSkeleton columns={columns} rows={6} />}>
        {!users.length ? (
          <StateMessage message="No se encontraron usuarios." />
        ) : (
          <div className={TABLE_WRAPPER}>
            <table className="table table-sm">
              <thead className={STICKY_HEAD}>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Puesto</th>
                  {withBranches && <th>Sucursales</th>}
                  <th>Último acceso</th>
                  <th>Contraseña</th>
                  <th>Estatus</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-base-200">
                    <td className="font-medium">
                      <div className="flex items-center gap-2">
                        <PersonAvatar name={user.name} photoUrl={user.photoUrl} size="xs" />
                        <Link href={listHref(TENANT_USERS_PATH, searchParams, { id: user.id })} className="link link-hover">
                          {user.name}
                        </Link>
                        {user.role === "owner" && <span className="badge badge-neutral badge-xs">Dueño</span>}
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>{user.position || "-"}</td>
                    {withBranches && (
                      <td className="max-w-56 truncate">
                        {user.role === "owner"
                          ? "Todas"
                          : user.branchIds.map((id) => `${branchName.get(id) ?? "?"}${id === user.defaultBranchId ? "*" : ""}`).join(", ") || "-"}
                      </td>
                    )}
                    <td className="whitespace-nowrap">{user.lastLoginAt ? dateTime.format(new Date(user.lastLoginAt)) : "Nunca"}</td>
                    <td>{user.mustChangePassword ? <span className="badge badge-warning badge-sm">Temporal</span> : "Propia"}</td>
                    <td><StatusBadge active={user.active} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {withBranches && <p className="text-base-content/60 mt-2 text-xs">* Sucursal por defecto</p>}
          </div>
        )}
      </PendingSwap>
      </ListBody>
      </ListLayout>
    </PendingNavigationRoot>
  );
}
