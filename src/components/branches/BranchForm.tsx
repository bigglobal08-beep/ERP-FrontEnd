"use client";

import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useWatch } from "react-hook-form";
import { createBranch, updateBranch } from "@/app/actions/branches-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldSchedule from "@/components/ui/form/FieldSchedule";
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
import {
  BRANCH_ROLES,
  BRANCH_SUPPLY_MODES,
  branchRoleLabel,
  branchSeries,
  type IBranch,
  type ITenantUserOption,
} from "@/lib/branches/interface";
import { BRANCHES_PATH, branchHref } from "@/lib/branches/routes";
import { TIMEZONES, timezoneLabel } from "@/lib/adminEmployees/interface";
import {
  branchSchema,
  COMPANY_TIMEZONE,
  toBranchInput,
  toBranchValues,
  type BranchSchemaInput,
  type BranchSchemaType,
} from "@/schemas/branch.schema";

const TIMEZONE_INFO =
  "Los checadores y empleados de esta sucursal checan con esta hora: retardos, salidas y faltas se calculan aquí. Cambiarla no recalcula días ya registrados.";

type Values = BranchSchemaInput;

/**
 * Alta y ficha de una sucursal. Con `branch` abre en solo lectura y Editar habilita los campos.
 * La Matriz no se desmarca ni se archiva: se marca otra como Matriz (el back también lo valida).
 */
export default function BranchForm({
  branch,
  branches,
  users,
  canEdit,
  fieldAccess,
  warehouses,
  companyTimezone,
}: {
  branch?: IBranch;
  // Todas las sucursales: para elegir de cuál se surte
  branches: IBranch[];
  users: ITenantUserOption[];
  canEdit: boolean;
  // Campos ocultos o de solo lectura para el usuario de la sesión
  fieldAccess?: FieldAccess;
  // Pestaña Almacenes (solo en la ficha): sus tarjetas y el botón para crear uno ligado a la sucursal
  warehouses?: ReactNode;
  // Zona de la empresa (Configuración de empleados → General); null si no se puede leer
  companyTimezone: string | null;
}) {
  const isCreate = !branch;
  const [tab, setTab] = useState("branch");
  const tabs = [
    { id: "branch", label: "Sucursal" },
    { id: "warehouses", label: "Almacenes", hidden: isCreate || !warehouses },
  ];
  const router = useRouter();
  const methods = useZodForm(branchSchema, { defaultValues: toBranchValues(branch) });
  const showError = useActionError(methods.setError);
  const [code, supplyMode, zipCode] = useWatch({ control: methods.control, name: ["code", "supplyMode", "address.zipCode"] });

  // Solo un CEDIS o una sucursal Mixta activa abastece a otras, y nunca a sí misma
  const sources = branches
    .filter((item) => item.id !== branch?.id && item.active && item.role !== "store")
    .map((item) => ({ value: item.id, label: item.name, hint: `${item.code} · ${branchRoleLabel(item.role)}` }));
  const userOptions = users.map((user) => ({ value: user.id, label: user.name, hint: user.email }));
  const series = branchSeries(code ?? "");
  // Mismas zonas que Configuración → General; la guardada se agrega si no es de la lista
  const zoneOptions = [
    { value: COMPANY_TIMEZONE, label: companyTimezone ? `La de la empresa (${timezoneLabel(companyTimezone)})` : "La de la empresa" },
    ...TIMEZONES,
    ...(branch?.timezone && !TIMEZONES.some((zone) => zone.value === branch.timezone) ? [{ value: branch.timezone, label: branch.timezone }] : []),
  ];

  const onSubmit = async (values: BranchSchemaType) => {
    const input = toBranchInput(values);
    // Cambiar la zona solo aplica a las checadas nuevas: se avisa antes de guardar
    if (branch && (branch.timezone ?? null) !== input.timezone) {
      const zone = input.timezone ?? companyTimezone;
      const name = zone ? timezoneLabel(zone) : "la empresa";
      const ok = await modalConfirm(`Las checadas nuevas de esta sucursal se calcularán con la hora de ${name}. Los días ya registrados no cambian.`, {
        title: "¿Cambiar la zona horaria?",
      });
      if (!ok) return false;
    }
    const res = await withLoading(branch ? updateBranch(branch.id, input) : createBranch(input), "Guardando sucursal...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    if (isCreate) router.push(res.data?.id ? branchHref(res.data.id) : BRANCHES_PATH);
    else router.refresh();
  };

  return (
    <FormLayout
      fullHeight methods={methods} onSubmit={onSubmit} readMode={!isCreate} canEdit={canEdit} resetAfterSave={isCreate} fieldAccess={fieldAccess}>
      <FormTabs tabs={tabs} value={tab} onChange={setTab} />
      <FormFields disabled={!canEdit}>
        {/* Se oculta sin desmontar: sus campos siguen en la validación */}
        <div className={tab === "branch" ? "flex flex-col gap-6" : "hidden"}>
          <FormGroup title="General" md={2} lg={3}>
            <FieldText<Values> name="name" label="Nombre *" maxLength={80} />
            <FieldText<Values>
              name="code"
              label="Código *"
              maxLength={6}
              hint={series.length ? `Series de sus facturas: ${series.join(", ")}` : "2 a 6 letras o números, ej. GDL"}
            />
            <FieldMany2one<Values> name="responsibleUserId" label="Responsable" options={userOptions} placeholder="Usuario encargado" />
            <FieldText<Values> name="phone" label="Teléfono" maxLength={30} inputMode="tel" />
            <FieldText<Values> name="email" label="Correo" maxLength={120} inputMode="email" />
            <FieldSelect<Values> name="timezone" label="Zona horaria" options={zoneOptions} info={TIMEZONE_INFO} />
          </FormGroup>

          <FieldsAddress<Values> name="address" />

          <FormGroup title="Facturación" description="RFC, razón social y sello digital son de la empresa; la sucursal aporta su lugar de expedición y sus series." md={2} lg={3}>
            <FieldText<Values>
              name="expeditionZipCode"
              label="CP de expedición"
              inputMode="numeric"
              maxLength={5}
              hint={`LugarExpedicion del CFDI. Vacío = el del domicilio${zipCode ? ` (${zipCode})` : ""}`}
            />
          </FormGroup>

          <FormGroup title="Rol y abastecimiento" md={2} lg={3}>
            <FieldSelect<Values> name="role" label="Rol *" options={BRANCH_ROLES} />
            <FieldSelect<Values> name="supplyMode" label="Cómo se surte *" options={BRANCH_SUPPLY_MODES} />
            <ConditionalRender cond={supplyMode !== "purchase"}>
              <FieldMany2one<Values>
                name="supplyBranchId"
                label="Se surte de *"
                options={sources}
                placeholder="CEDIS o sucursal Mixta"
                hint="Solo un CEDIS o una sucursal Mixta activa abastece a otras"
              />
            </ConditionalRender>
          </FormGroup>
          <p className="text-base-content/60 -mt-3 text-sm">
            {BRANCH_ROLES.map((role) => `${role.label}: ${role.hint.toLowerCase()}`).join(". ")}.
          </p>

          <FieldSchedule<Values> name="schedule" hint="Solo informativo: se muestra en la ficha y en documentos" />

          <FormGroup md={2}>
            {/* La Matriz se cambia marcando otra: aquí no se desmarca */}
            <fieldset disabled={!!branch?.isMain} className="min-w-0">
              <FieldBoolean<Values>
                name="isMain"
                label="Es la Matriz"
                variant="toggle"
                hint={branch?.isMain ? "Para cambiarla, marca otra sucursal como Matriz" : "La Matriz actual deja de serlo"}
              />
            </fieldset>
            <ConditionalRender cond={!isCreate}>
              <fieldset disabled={!!branch?.isMain} className="min-w-0">
                <FieldBoolean<Values>
                  name="active"
                  label="Sucursal activa"
                  variant="toggle"
                  hint={branch?.isMain ? "La Matriz no se archiva" : "Archivada: deja de estar disponible para operar"}
                />
              </fieldset>
            </ConditionalRender>
          </FormGroup>
        </div>
        {!isCreate && warehouses && <div className={tab === "warehouses" ? "" : "hidden"}>{warehouses}</div>}
      </FormFields>
    </FormLayout>
  );
}
