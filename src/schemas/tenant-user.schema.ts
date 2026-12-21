import { z } from "zod";
import { moduleAccess, NO_ACCESS } from "@/lib/tenantAuth/access";
import type { IPermissionModule, ITenantPermissions, ITenantUser, TenantUserInput } from "@/lib/tenantUsers/interface";

const moduleAccessSchema = z.object({
  read: z.boolean(),
  create: z.boolean(),
  update: z.boolean(),
  delete: z.boolean(),
  fields: z.record(z.string(), z.enum(["hidden", "readonly"])),
  operations: z.record(z.string(), z.boolean()).optional(),
});

// Mismas reglas que el validador del back (tenant-users.validator.ts). withBranches: la empresa tiene Sucursales
// y el usuario no es el dueño (el dueño trabaja en todas).
export const tenantUserSchema = (withBranches: boolean) =>
  z
    .object({
      name: z.string().trim().min(2, "El nombre lleva al menos 2 caracteres").max(120, "Máximo 120 caracteres"),
      email: z.email("Ingresa un correo válido").trim().toLowerCase(),
      position: z.string().trim().max(80, "Máximo 80 caracteres"),
      phone: z.string().trim().max(30, "Máximo 30 caracteres"),
      branchIds: z.array(z.string()),
      defaultBranchId: z.string().nullable(),
      warehouseIds: z.array(z.string()),
      active: z.boolean(),
      permissions: z.record(z.string(), moduleAccessSchema),
    })
    .superRefine((value, ctx) => {
      if (!withBranches) return;
      if (!value.branchIds.length) ctx.addIssue({ code: "custom", path: ["branchIds"], message: "Asigna al menos una sucursal" });
      if (value.defaultBranchId && !value.branchIds.includes(value.defaultBranchId)) {
        ctx.addIssue({ code: "custom", path: ["defaultBranchId"], message: "Debe ser una de sus sucursales" });
      }
    });

export type TenantUserSchemaInput = z.input<ReturnType<typeof tenantUserSchema>>;
export type TenantUserSchemaType = z.output<ReturnType<typeof tenantUserSchema>>;

/** Un renglón por módulo contratado: lo que ya tiene, o sin acceso (el alta empieza sin acceso a nada). */
export const toPermissionValues = (catalog: IPermissionModule[], permissions: ITenantPermissions = {}): ITenantPermissions =>
  Object.fromEntries(
    catalog.map((module) => {
      const current = permissions[module.key];
      return [
        module.key,
        current ? { ...NO_ACCESS, ...current, fields: { ...(current.fields ?? {}) }, operations: { ...(current.operations ?? {}) } } : { ...NO_ACCESS, fields: {}, operations: {} },
      ];
    }),
  );

export const toTenantUserValues = (user: ITenantUser | undefined, catalog: IPermissionModule[]): TenantUserSchemaInput => ({
  name: user?.name ?? "",
  email: user?.email ?? "",
  position: user?.position ?? "",
  phone: user?.phone ?? "",
  branchIds: user?.branchIds ?? [],
  defaultBranchId: user?.defaultBranchId ?? null,
  warehouseIds: user?.warehouseIds ?? [],
  active: user?.active ?? true,
  permissions: toPermissionValues(catalog, user?.permissions),
});

const FIELD_LEVEL = { visible: 0, readonly: 1, hidden: 2 } as const;

/**
 * Alta copiando a otro usuario: su puesto, sucursales, almacenes y permisos; nombre, correo y teléfono van vacíos.
 * Los permisos se recortan a los de quien la da de alta (no puede dar más de lo que tiene; el back lo valida igual).
 */
export const toCopiedTenantUserValues = (
  template: ITenantUser,
  catalog: IPermissionModule[],
  actor: Pick<ITenantUser, "role" | "permissions">,
): TenantUserSchemaInput => {
  const permissions = toPermissionValues(catalog, template.permissions);
  if (actor.role !== "owner") {
    for (const [key, access] of Object.entries(permissions)) {
      const own = moduleAccess(actor, key);
      const fields = { ...access.fields };
      for (const [field, restriction] of Object.entries(own.fields)) {
        if (FIELD_LEVEL[fields[field] ?? "visible"] < FIELD_LEVEL[restriction]) fields[field] = restriction;
      }
      const read = access.read && own.read;
      permissions[key] = {
        ...access,
        read,
        create: read && access.create && own.create,
        update: read && access.update && own.update,
        delete: read && access.delete && own.delete,
        fields,
      };
    }
  }
  return {
    ...toTenantUserValues(undefined, catalog),
    position: template.position ?? "",
    branchIds: template.branchIds,
    defaultBranchId: template.defaultBranchId,
    warehouseIds: template.warehouseIds ?? [],
    permissions,
  };
};

/**
 * Sin Sucursales (o el dueño) no se mandan sucursales: el back no las toca. Los permisos solo se mandan si se pueden
 * cambiar (no al dueño ni los propios). Los módulos sin leer se mandan vacíos y así quedan sin acceso.
 */
export const toTenantUserInput = (
  values: TenantUserSchemaType,
  { withBranches, withPermissions }: { withBranches: boolean; withPermissions: boolean },
): TenantUserInput => {
  const { branchIds, defaultBranchId, warehouseIds, permissions, ...rest } = values;
  const input: TenantUserInput = withBranches
    ? { ...rest, branchIds, defaultBranchId: defaultBranchId ?? branchIds[0] ?? null, warehouseIds }
    : (rest as TenantUserInput);
  if (withPermissions) {
    input.permissions = Object.fromEntries(
      Object.entries(permissions).map(([key, access]) => [key, access.read ? access : { ...access, create: false, update: false, delete: false }]),
    );
  }
  return input;
};
