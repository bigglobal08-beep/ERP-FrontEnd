"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import { createTenantUser, resetTenantUserPassword, updateTenantUser } from "@/app/actions/tenant-users-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldRestricted from "@/components/ui/form/FieldRestricted";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup, { FormCol } from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs from "@/components/ui/form/FormTabs";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import SecretDialog from "@/components/ui/modal/SecretDialog";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { IBranch } from "@/lib/branches/interface";
import type { IPermissionModule, ITenantPermissions, ITenantUser, IUserWarehouseOption } from "@/lib/tenantUsers/interface";
import { tenantUserHref } from "@/lib/tenantUsers/routes";
import {
  tenantUserSchema,
  toCopiedTenantUserValues,
  toTenantUserInput,
  toTenantUserValues,
  type TenantUserSchemaInput,
  type TenantUserSchemaType,
} from "@/schemas/tenant-user.schema";
import TenantUserPermissions from "./TenantUserPermissions";

type Values = TenantUserSchemaInput;

/**
 * Alta y ficha de un usuario de la empresa, en dos pestañas: Información general y Permisos (por módulo contratado;
 * el alta empieza sin acceso a nada). Al dueño no se le asignan permisos (tiene todos) y nadie cambia los suyos. Al darlo de alta (o restablecer su contraseña) se muestra UNA vez la
 *
 * Al darlo de alta (o restablecer su contraseña) se muestra UNA vez la contraseña temporal para entregársela. El dueño trabaja en todas las sucursales y no se desactiva.
 */
export default function TenantUserForm({
  user,
  copyOf,
  branches,
  warehouses = [],
  withBranches,
  selfId,
  catalog,
  sources,
  positions,
  actor,
  canEdit,
  fieldAccess,
}: {
  user?: ITenantUser;
  // Alta copiando a otro usuario (puesto, sucursales, almacenes y permisos)
  copyOf?: ITenantUser;
  branches: IBranch[];
  // Almacenes elegibles como permitidos (todos los de la empresa; aquí se filtran por las sucursales elegidas)
  warehouses?: IUserWarehouseOption[];
  // La empresa tiene Sucursales
  withBranches: boolean;
  // Usuario de la sesión: no se desactiva ni restablece su propia contraseña aquí
  selfId: string;
  // Módulos contratados con sus permisos asignables
  catalog: IPermissionModule[];
  // Usuarios de los que se pueden copiar los permisos
  sources: { id: string; name: string; permissions: ITenantPermissions }[];
  // Puestos que ya usan los usuarios de la empresa (se elige uno o se crea otro)
  positions: string[];
  // Quien edita: no da permisos que él no tiene
  actor: Pick<ITenantUser, "role" | "permissions">;
  // Puede editar usuarios (en el alta, crear)
  canEdit: boolean;
  // Campos ocultos o de solo lectura en Usuarios para quien edita
  fieldAccess: FieldAccess;
}) {
  const isCreate = !user;
  const isOwner = user?.role === "owner";
  const isSelf = user?.id === selfId;
  const pickBranches = withBranches && !isOwner;
  // Al dueño no se le asignan y nadie cambia los suyos; tampoco si quien edita no puede tocar el campo
  const editPermissions = !isOwner && !isSelf && !fieldAccess.permissions;
  const [tab, setTab] = useState("general");
  const router = useRouter();
  const methods = useZodForm(tenantUserSchema(pickBranches), {
    defaultValues: copyOf && !user ? toCopiedTenantUserValues(copyOf, catalog, actor) : toTenantUserValues(user, catalog),
  });
  const showError = useActionError(methods.setError);
  const selected = (useWatch({ control: methods.control, name: "branchIds" }) ?? []) as string[];
  // Contraseña temporal recién generada (y a dónde ir al cerrar el diálogo)
  const [secret, setSecret] = useState<{ password: string; next: string | null } | null>(null);

  // Activas, más las archivadas que ya tenía (se conservan)
  const branchOptions = branches
    .filter((branch) => branch.active || user?.branchIds.includes(branch.id))
    .map((branch) => ({ value: branch.id, label: branch.name, hint: branch.active ? branch.code : `${branch.code} · archivada` }));
  const defaultOptions = branchOptions.filter((option) => selected.includes(option.value)).map(({ value, label }) => ({ value, label }));

  // Almacenes de las sucursales elegidas (activos, más los archivados que ya tenía), agrupados por sucursal
  const branchNames = new Map(branches.map((branch) => [branch.id, branch.name]));
  const warehouseOptions = warehouses
    .filter((warehouse) => selected.includes(warehouse.branchId) && (warehouse.active || user?.warehouseIds.includes(warehouse.id)))
    .map((warehouse) => ({
      value: warehouse.id,
      label: warehouse.name,
      hint: warehouse.active ? warehouse.code : `${warehouse.code} · archivado`,
      group: branchNames.get(warehouse.branchId) ?? "Sucursal",
    }));
  const pickedWarehouses = (useWatch({ control: methods.control, name: "warehouseIds" }) ?? []) as string[];
  // Al quitar una sucursal se quitan sus almacenes
  const branchOf = new Map(warehouses.map((warehouse) => [warehouse.id, warehouse.branchId]));
  const stale = pickedWarehouses.filter((id) => branchOf.has(id) && !selected.includes(branchOf.get(id)!)).join(",");
  useEffect(() => {
    if (!stale) return;
    const remove = stale.split(",");
    const current = (methods.getValues("warehouseIds") ?? []) as string[];
    methods.setValue(
      "warehouseIds",
      current.filter((id) => !remove.includes(id)),
      { shouldDirty: true },
    );
  }, [stale, methods]);

  const onSubmit = async (values: TenantUserSchemaType) => {
    const input = toTenantUserInput(values, { withBranches: pickBranches, withPermissions: editPermissions });
    if (isCreate) delete input.active;
    const res = await withLoading(user ? updateTenantUser(user.id, input) : createTenantUser(input), "Guardando usuario...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    const password = res.dataExtra?.temporaryPassword as string | undefined;
    if (isCreate && password) {
      setTab("general");
      setSecret({ password, next: res.data?.id ? tenantUserHref(res.data.id) : null });
      return;
    }
    router.refresh();
  };

  const reset = async () => {
    if (!user) return;
    const ok = await modalConfirm(`Se generará una contraseña temporal nueva para ${user.name}; la actual dejará de servir.`, {
      title: "¿Restablecer la contraseña?",
      confirmText: "Restablecer",
    });
    if (!ok) return;
    const res = await withLoading(resetTenantUserPassword(user.id), "Generando...");
    if (!res.success) return modalError(res.message);
    setSecret({ password: res.dataExtra?.temporaryPassword as string, next: null });
  };

  return (
    <>
      <FormLayout
      fullHeight
        methods={methods}
        onSubmit={onSubmit}
        readMode={!isCreate}
        canEdit={canEdit}
        resetAfterSave={isCreate}
        fieldAccess={fieldAccess}
      >
        <FormTabs
          tabs={[
            { id: "general", label: "Información general" },
            { id: "permissions", label: "Permisos", hidden: fieldAccess.permissions === "hidden" },
          ]}
          value={tab}
          onChange={setTab}
        />
        <FormFields
          disabled={!canEdit}
          // Va con el cuerpo de la ficha (y su scroll), pero funciona en solo lectura
          footer={
            user && !isSelf && canEdit ? (
              <div className="border-base-300 rounded-box mt-6 flex flex-wrap items-center justify-between gap-2 border p-4">
                <div className="text-sm">
                  <p className="font-medium">Contraseña</p>
                  <p className="text-base-content/60">
                    {user.mustChangePassword ? "Tiene una contraseña temporal sin cambiar." : "Ya eligió su propia contraseña."} Si la olvidó,
                    genera una temporal nueva.
                  </p>
                </div>
                <button type="button" className="btn btn-sm" onClick={reset}>
                  <KeyRound className="size-4" />
                  Restablecer contraseña
                </button>
              </div>
            ) : null
          }
        >
          {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
          <div className={tab === "general" ? "flex flex-col gap-6" : "hidden"}>
            <FormGroup title="Datos" md={2}>
              <FieldText<Values> name="name" label="Nombre *" maxLength={120} />
              <FieldText<Values> name="email" label="Correo *" maxLength={160} inputMode="email" hint="Con él entra al sistema" />
              <FieldMany2one<Values>
                name="position"
                label="Puesto"
                options={positions.map((position) => ({ value: position, label: position }))}
                allowCreate
                maxLength={80}
                placeholder="Buscar o crear, ej. Vendedor"
              />
              <FieldText<Values> name="phone" label="Teléfono" maxLength={30} inputMode="tel" />
            </FormGroup>

            <ConditionalRender cond={withBranches}>
              {isOwner ? (
                <p className="text-base-content/70 text-sm">Es el dueño: trabaja en todas las sucursales.</p>
              ) : (
                <FormGroup title="Sucursales" description="Solo ve y opera en estas sucursales; al entrar queda en la de por defecto." md={2}>
                  <FieldMany2many<Values> name="branchIds" label="Sucursales *" options={branchOptions} placeholder="Elige una o varias" />
                  <FieldSelect<Values>
                    name="defaultBranchId"
                    label="Sucursal por defecto"
                    options={defaultOptions}
                    placeholder="La primera de la lista"
                  />
                  <FormCol md={2}>
                    <FieldMany2many<Values>
                      name="warehouseIds"
                      label="Almacenes permitidos"
                      options={warehouseOptions}
                      max={200}
                      placeholder={selected.length ? "Todos los de sus sucursales" : "Elige primero sus sucursales"}
                      emptyText="Todos los de sus sucursales"
                      info="En cada sucursal donde elijas almacenes, solo ve y opera esos; en las sucursales donde no elijas ninguno, todos. Siempre recibe los traspasos en tránsito de sus sucursales."
                    />
                  </FormCol>
                </FormGroup>
              )}
            </ConditionalRender>

            <ConditionalRender cond={!isCreate && !isOwner && !isSelf}>
              <FieldBoolean<Values> name="active" label="Usuario activo" variant="toggle" hint="Desactivado ya no entra; nunca se borra" />
            </ConditionalRender>
          </div>

          <div className={tab === "permissions" ? "" : "hidden"}>
            {isOwner ? (
              <p className="text-base-content/70 text-sm">Es el dueño: tiene todos los permisos en todos los módulos.</p>
            ) : isSelf ? (
              <p className="text-base-content/70 text-sm">Tus propios permisos los cambia el dueño o quien administre usuarios.</p>
            ) : (
              <FieldRestricted name="permissions">
                <TenantUserPermissions catalog={catalog} sources={sources} actor={actor} />
              </FieldRestricted>
            )}
          </div>
        </FormFields>
      </FormLayout>


      {secret && (
        <SecretDialog
          title="Contraseña temporal"
          message="Entrégasela al usuario: entra con ella y el sistema le pide cambiarla."
          secret={secret.password}
          onClose={() => {
            const next = secret.next;
            setSecret(null);
            if (next) router.push(next);
            else router.refresh();
          }}
        />
      )}
    </>
  );
}
