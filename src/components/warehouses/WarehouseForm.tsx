"use client";

import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import { createWarehouse, updateWarehouse } from "@/app/actions/warehouses-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldsAddress from "@/components/ui/form/FieldsAddress";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs from "@/components/ui/form/FormTabs";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ITenantUserOption } from "@/lib/branches/interface";
import { WAREHOUSE_TYPES, type IWarehouse, type IWarehouseBranch } from "@/lib/warehouses/interface";
import { WAREHOUSES_PATH, warehouseHref } from "@/lib/warehouses/routes";
import { toAddressValues, type AddressValues } from "@/schemas/address.schema";
import { hasAddress } from "@/schemas/client.schema";
import { toWarehouseInput, toWarehouseValues, warehouseSchema, type WarehouseSchemaInput, type WarehouseSchemaType } from "@/schemas/warehouse.schema";

type Values = WarehouseSchemaInput;

const sameAddress = (a: AddressValues, b: AddressValues) =>
  (Object.keys(b) as (keyof AddressValues)[]).every((key) => (a[key] ?? "").trim() === (b[key] ?? "").trim());

/**
 * Alta y ficha de un almacén. Con `warehouse` abre en solo lectura y Editar habilita los campos.
 * Con `branch` (alta desde la ficha de una sucursal) nace ligado a ella, con su domicilio, y la sucursal no se cambia.
 * Al elegir otra sucursal, el domicilio se llena con el de ella; si ya hay uno distinto, pregunta antes de reemplazarlo.
 */
export default function WarehouseForm({
  warehouse,
  branch,
  branches,
  users,
  warehouses,
  canEdit,
  fieldAccess,
  returnHref,
  locations,
}: {
  warehouse?: IWarehouse;
  branch?: IWarehouseBranch | null;
  branches: IWarehouseBranch[];
  users: ITenantUserOption[];
  // Para "Recibe traspasos de" (todos los almacenes de la empresa)
  warehouses: IWarehouse[];
  canEdit: boolean;
  fieldAccess?: FieldAccess;
  // A dónde ir después del alta (la ficha de la sucursal si se creó desde ahí)
  returnHref?: string;
  // Pestaña Ubicaciones (solo en la ficha de un almacén que controla ubicaciones)
  locations?: ReactNode;
}) {
  const isCreate = !warehouse;
  const [tab, setTab] = useState("warehouse");
  const showLocations = !isCreate && !!warehouse?.usesLocations && !!locations;
  const tabs = [
    { id: "warehouse", label: "Almacén" },
    { id: "locations", label: "Ubicaciones", hidden: !showLocations },
  ];
  const router = useRouter();
  const methods = useZodForm(warehouseSchema, { defaultValues: toWarehouseValues(warehouse, branch) });
  const showError = useActionError(methods.setError);

  // Activas, más la actual aunque esté archivada (para que se vea su nombre)
  const branchOptions = branches
    .filter((item) => item.active || item.id === warehouse?.branchId)
    .map((item) => ({ value: item.id, label: item.name, hint: item.active ? item.code : `${item.code} · archivada` }));
  const userOptions = users.map((user) => ({ value: user.id, label: user.name, hint: user.email }));

  const fillAddress = async (branchId: string | null, form: UseFormReturn<Values>) => {
    const selected = branches.find((item) => item.id === branchId);
    if (!selected?.address) return;
    const next = toAddressValues(selected.address);
    const current = form.getValues("address");
    if (hasAddress(current) && !sameAddress(current, next)) {
      const ok = await modalConfirm(`¿Reemplazar el domicilio del almacén con el de ${selected.name}?`, {
        title: "Domicilio del almacén",
        confirmText: "Reemplazar",
      });
      if (!ok) return;
    }
    form.setValue("address", next, { shouldDirty: true });
  };

  const onSubmit = async (values: WarehouseSchemaType) => {
    const input = toWarehouseInput(values);
    const res = await withLoading(warehouse ? updateWarehouse(warehouse.id, input) : createWarehouse(input), "Guardando almacén...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    if (isCreate) router.push(returnHref ?? (res.data?.id ? warehouseHref(res.data.id) : WAREHOUSES_PATH));
    else router.refresh();
  };

  return (
    <FormLayout fullHeight methods={methods} onSubmit={onSubmit} readMode={!isCreate} canEdit={canEdit} resetAfterSave={isCreate} fieldAccess={fieldAccess}>
      <FormTabs tabs={tabs} value={tab} onChange={setTab} />
      {/* Ubicaciones va en el footer: funciona en solo lectura (no es un campo del almacén) */}
      <FormFields disabled={!canEdit} footer={showLocations ? <div className={tab === "locations" ? "" : "hidden"}>{locations}</div> : undefined}>
        {/* Se oculta sin desmontar: sus campos siguen en la validación */}
        <div className={tab === "warehouse" ? "flex flex-col gap-6" : "hidden"}>
          <FormGroup title="General" md={2} lg={3}>
            {/* Desde la ficha de la sucursal, la sucursal ya viene ligada */}
            <fieldset disabled={!!branch && isCreate} className="min-w-0">
              <FieldMany2one<Values>
                name="branchId"
                label="Sucursal *"
                options={branchOptions}
                placeholder="Elige la sucursal"
                hint={branch && isCreate ? "Se crea en esta sucursal" : "Al elegirla, el domicilio se llena con el de la sucursal"}
                onChange={fillAddress}
              />
            </fieldset>
            <FieldText<Values> name="name" label="Nombre *" maxLength={80} placeholder="Ej. Almacén general" />
            <FieldText<Values> name="code" label="Código *" maxLength={12} hint="2 a 12 letras, números o guiones, ej. GDL-01" />
            <FieldSelect<Values> name="type" label="Uso del almacén *" options={WAREHOUSE_TYPES} />
            <FieldMany2one<Values> name="responsibleUserId" label="Responsable" options={userOptions} placeholder="Usuario encargado" allowClear />
          </FormGroup>
          <p className="text-base-content/60 -mt-3 text-sm">{WAREHOUSE_TYPES.map((type) => `${type.label}: ${type.hint.toLowerCase()}`).join(". ")}.</p>

          <FieldsAddress<Values>
            name="address"
            description="Se copia de la sucursal y se puede cambiar (ej. una bodega en otra calle). Vacío = sin domicilio."
          />

          <FormGroup md={2}>
            <FieldBoolean<Values>
              name="usesLocations"
              label="Controla ubicaciones"
              variant="toggle"
              hint="Zonas, pasillos, racks y niveles; al activarlo se crean Recepción y Embarque. Guarda y crea en la pestaña Ubicaciones dónde se acomoda la mercancía: sin eso no se puede vender."
            />
            <FieldBoolean<Values>
              name="salesDefault"
              label="Almacén de ventas"
              variant="toggle"
              hint="El que proponen los pedidos de venta de su sucursal. Uno por sucursal: marcar este le quita la marca al anterior."
            />
            <ConditionalRender cond={!isCreate}>
              <FieldBoolean<Values> name="active" label="Almacén activo" variant="toggle" hint="Archivado: deja de recibir movimientos" />
            </ConditionalRender>
          </FormGroup>

          <FormGroup title="Traspasos">
            <FieldMany2many<Values>
              name="acceptsFromIds"
              label="Recibe traspasos de"
              options={warehouses
                .filter((item) => item.id !== warehouse?.id && item.type !== "transit")
                .map((item) => ({ value: item.id, label: `${item.code} · ${item.name}`, hint: item.branchName ?? undefined }))}
              emptyText="De cualquier almacén"
              hint="Solo estos almacenes le pueden mandar traspasos. Vacío = de cualquiera. El reacomodo entre sus ubicaciones siempre se permite."
            />
          </FormGroup>
        </div>
      </FormFields>
    </FormLayout>
  );
}
