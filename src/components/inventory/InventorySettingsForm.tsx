"use client";

import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import { Calculator } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { updateInventorySettings } from "@/app/actions/inventory-actions";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ITenantUserOption } from "@/lib/branches/interface";
import { INITIAL_LOAD_METHODS, RESERVATION_POLICIES, type IInventorySettings } from "@/lib/inventory/interface";
import {
  inventorySettingsSchema,
  toInventorySettingsInput,
  toInventorySettingsValues,
  type InventorySettingsSchemaInput,
  type InventorySettingsSchemaType,
} from "@/schemas/inventory-settings.schema";

type Values = InventorySettingsSchemaInput;

/**
 * Configuración de Inventario de la empresa. Abre en solo lectura; Editar habilita los campos.
 * El costeo es fijo (costo promedio por empresa) y solo se informa.
 */
export default function InventorySettingsForm({
  settings,
  users,
  positions,
  canEdit,
  fieldAccess,
}: {
  settings: IInventorySettings;
  users: ITenantUserOption[];
  // Puestos para el filtro de almacenistas: del catálogo de empleados (employee) o de los usuarios (user)
  positions: { source: "employee" | "user"; options: { value: string; label: string }[] } | null;
  canEdit: boolean;
  fieldAccess?: FieldAccess;
}) {
  const router = useRouter();
  const methods = useZodForm(inventorySettingsSchema, { defaultValues: toInventorySettingsValues(settings) });
  const showError = useActionError(methods.setError);
  // Sin permitir cerrar faltantes, la opción propuesta queda fija en dejar pendiente
  const allowCloseShortage = methods.watch("allowCloseShortage");
  useEffect(() => {
    if (!allowCloseShortage && methods.getValues("shortageDefault") === "close") methods.setValue("shortageDefault", "backorder", { shouldDirty: true });
  }, [allowCloseShortage, methods]);
  const userOptions = users.map((user) => ({ value: user.id, label: user.name, hint: user.email }));

  const onSubmit = async (values: InventorySettingsSchemaType) => {
    const res = await withLoading(updateInventorySettings(toInventorySettingsInput(values)), "Guardando configuración...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormLayout fullHeight methods={methods} onSubmit={onSubmit} readMode canEdit={canEdit} fieldAccess={fieldAccess}>
      <FormFields disabled={!canEdit}>
        <div className="flex flex-col gap-6">
          <div role="note" className="alert alert-info alert-soft text-sm">
            <Calculator className="size-5" />
            <span>
              <strong>Costeo: costo promedio por empresa.</strong> Cada entrada con costo (compra, sobrante) recalcula el costo del producto; las salidas y
              traspasos salen al costo promedio vigente. Las existencias negativas están bloqueadas y los ajustes siempre se autorizan.
            </span>
          </div>

          <FormGroup title="Reservas" description="Cuándo se aparta la mercancía de un pedido de venta.">
            <FieldRadio<Values> name="reservationPolicy" options={RESERVATION_POLICIES} />
          </FormGroup>

          <FormGroup title="Carga inicial" description="Formas permitidas para cargar las existencias con las que arranca un almacén.">
            <FieldMany2many<Values>
              name="initialLoadMethods"
              label="Formas permitidas *"
              options={INITIAL_LOAD_METHODS.map((method) => ({ value: method.value, label: method.label, hint: method.hint }))}
              placeholder="Agregar forma"
              emptyText="Deja al menos una"
            />
          </FormGroup>

          <FormGroup title="Autorizaciones" description="Quién quede vacío: nadie puede autorizar. Quien solicita un ajuste no se lo autoriza a sí mismo." md={2}>
            <FieldMany2many<Values>
              name="negativeStockApproverIds"
              label="Autorizan salidas sin existencia"
              options={userOptions}
              max={20}
              placeholder="Agregar usuario"
              emptyText="Nadie: las salidas sin existencia quedan bloqueadas"
              hint="Ventas o traspasos cuando el sistema dice que no hay"
            />
            <FieldMany2many<Values>
              name="adjustmentApproverIds"
              label="Autorizan ajustes"
              options={userOptions}
              max={20}
              placeholder="Agregar usuario"
              emptyText="Nadie: los ajustes quedan pendientes"
              hint="Mermas, sobrantes, faltantes y diferencias de conteos"
            />
          </FormGroup>

          {positions && (
            <FormGroup
              title="Almacenistas"
              description={
                positions.source === "employee"
                  ? "Quiénes aparecen en Surtió y Recibió de los documentos: empleados activos de estos puestos (Administración de empleados). Vacío = todos."
                  : "Quiénes aparecen en Surtió y Recibió de los documentos: usuarios activos con estos puestos (campo Puesto del usuario). Vacío = todos."
              }
            >
              {positions.source === "employee" ? (
                <FieldMany2many<Values>
                  name="stockKeeperPositionIds"
                  label="Puestos de almacenistas"
                  options={positions.options}
                  max={50}
                  placeholder="Agregar puesto"
                  emptyText="Todos los empleados activos"
                />
              ) : (
                <FieldMany2many<Values>
                  name="stockKeeperUserPositions"
                  label="Puestos de almacenistas (usuarios)"
                  options={positions.options}
                  max={50}
                  placeholder="Agregar puesto"
                  emptyText="Todos los usuarios activos"
                  hint="Los puestos capturados en Usuarios; conviene escribirlos siempre igual (ej. Almacenista)"
                />
              )}
            </FormGroup>
          )}

          <FormGroup title="Traspasos sin existencia suficiente" description="Al aplicar o enviar un traspaso con faltantes se envía lo disponible y se elige qué pasa con lo que falta." md={2}>
            <FieldSelect<Values>
              name="shortageDefault"
              label="Opción propuesta"
              disabled={!allowCloseShortage}
              options={[
                { value: "backorder", label: "Dejar pendiente lo que falta (traspaso nuevo ligado)" },
                { value: "close", label: "Cerrar el faltante" },
              ]}
            />
            <FieldBoolean<Values>
              name="allowCloseShortage"
              label="Permitir cerrar el faltante sin pendiente"
              variant="toggle"
              hint="Además, el usuario necesita la acción «Cerrar faltantes sin pendiente» en sus permisos y debe escribir un motivo"
            />
          </FormGroup>

          <FormGroup title="Recepción de traspasos incompleta" description="Si al recibir no llegó todo, lo que falta sigue en tránsito en un traspaso nuevo ligado (Por recibir)." md={2}>
            <FieldBoolean<Values>
              name="allowCloseReceiptShortage"
              label="Permitir cerrar lo que no llegó como faltante"
              variant="toggle"
              hint="Sale del tránsito como merma. Además, el usuario necesita la acción «Cerrar faltantes al recibir» en sus permisos y debe escribir un motivo"
            />
          </FormGroup>

          <FormGroup title="Lotes" md={2}>
            <FieldNumber<Values>
              name="expiryAlertDays"
              label="Avisar lotes por caducar con"
              widget="integer"
              hint="Días de anticipación (0 = sin aviso)"
            />
          </FormGroup>
        </div>
      </FormFields>
    </FormLayout>
  );
}
