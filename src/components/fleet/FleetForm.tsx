"use client";

import { Ban, PauseCircle, PlayCircle, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";
import { changeFleetStatus, saveFleet } from "@/app/actions/fleet-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalConfirm, modalError, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import type { ActionResponse } from "@/lib/definitions";
import useZodForm from "@/hooks/useZodForm";
import {
  EXPIRY_BADGE,
  EXPIRY_LABELS,
  type FleetKind,
  type IDriver,
  type IDriverUser,
  type IFleetCatalogs,
  type IFleetOption,
  type IFleetRecord,
  type ITrailer,
  type IVehicle,
} from "@/lib/fleet/interface";
import { fleetHref, FLEET_TEXTS } from "@/lib/fleet/routes";
import {
  driverSchema,
  toDriverValues,
  toFleetInput,
  toTrailerValues,
  toVehicleValues,
  trailerSchema,
  vehicleSchema,
  type DriverSchemaInput,
  type TrailerSchemaInput,
  type VehicleSchemaInput,
} from "@/schemas/fleet.schema";

export interface FleetCan {
  create: boolean;
  update: boolean;
  // Taller (vehículos y remolques) o suspender (choferes)
  pause: boolean;
  retire: boolean;
}

const date = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));

/** Estado, vencimientos y lo que falta para la Carta Porte, con los botones de estado. */
function RecordHeader({ kind, record, can }: { kind: FleetKind; record: IFleetRecord; can: FleetCan }) {
  const router = useRouter();
  const isDriver = kind === "drivers";
  const run = async (action: "pause" | "resume" | "retire" | "reactivate") => {
    let reason: string | null = null;
    if (action === "retire") {
      reason = await modalPrompt(`¿Por qué se da de baja ${record.code}?`, {
        title: "Dar de baja",
        label: "Motivo",
        minLength: 3,
        maxLength: 500,
        confirmText: "Dar de baja",
      });
      if (reason === null) return;
    } else if (
      !(await modalConfirm(
        action === "pause" ? (isDriver ? `¿Suspender a ${record.code}?` : `¿Mandar ${record.code} a taller?`) : `¿Regresar ${record.code} a activo?`,
      ))
    )
      return;
    const res = await withLoading(changeFleetStatus(kind, record.id, action, reason), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };
  return (
    <div className="mb-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <ConditionalRender cond={can.pause && record.status === "active"}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => run("pause")}>
            <PauseCircle className="size-4" />
            {isDriver ? "Suspender" : "Mandar a taller"}
          </button>
        </ConditionalRender>
        <ConditionalRender cond={can.pause && (record.status === "maintenance" || record.status === "suspended")}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => run("resume")}>
            <PlayCircle className="size-4" />
            Regresar a activo
          </button>
        </ConditionalRender>
        <ConditionalRender cond={can.retire && record.status !== "retired"}>
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => run("retire")}>
            <Ban className="size-4" />
            Dar de baja
          </button>
        </ConditionalRender>
        <ConditionalRender cond={can.retire && record.status === "retired"}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => run("reactivate")}>
            <RotateCcw className="size-4" />
            Reactivar
          </button>
        </ConditionalRender>
      </div>
      {record.status === "retired" && record.retireReason && (
        <div role="alert" className="alert alert-soft text-sm">
          Dado de baja: {record.retireReason}
        </div>
      )}
      {record.cartaPorteReady ? (
        <div role="alert" className="alert alert-success alert-soft text-sm">
          Listo para la Carta Porte.
        </div>
      ) : (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          Para la Carta Porte falta: {record.cartaPorteMissing.join(", ")}.
        </div>
      )}
      {!!record.expiries.length && (
        <div className="flex flex-wrap gap-2 text-sm">
          {record.expiries.map((item) => (
            <span key={item.label} className={`badge badge-soft ${EXPIRY_BADGE[item.state]}`}>
              {item.label}: {date(item.date)} · {EXPIRY_LABELS[item.state]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function useSubmit(kind: FleetKind, record: IFleetRecord | undefined) {
  const router = useRouter();
  return async (values: Record<string, unknown>, showError: (res: ActionResponse<IFleetRecord>) => Promise<unknown>) => {
    const res = await withLoading(saveFleet(kind, record?.id ?? null, toFleetInput(values)), "Guardando...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    if (!record && res.data) router.push(fleetHref(kind, res.data.id));
    else router.refresh();
  };
}

type Common = {
  branches: { value: string; label: string }[];
  defaultBranchId: string;
  canEdit: boolean;
  autoCode: boolean;
  prefix: string;
};

function VehicleForm({
  vehicle,
  catalogs,
  drivers,
  trailers,
  ...common
}: Common & { vehicle?: IVehicle; catalogs: IFleetCatalogs; drivers: IFleetOption[]; trailers: IFleetOption[] }) {
  const methods = useZodForm(vehicleSchema, { defaultValues: toVehicleValues(vehicle, common.defaultBranchId) });
  const showError = useActionError(methods.setError);
  const submit = useSubmit("vehicles", vehicle);
  const [ownership, config] = useWatch({ control: methods.control, name: ["ownership", "vehicleConfig"] });
  const trailerRule = catalogs.vehicleConfigs.find((item) => item.value === config)?.trailer;
  type V = VehicleSchemaInput;
  return (
    <FormLayout methods={methods} onSubmit={(values) => submit(values, showError)} readMode={!!vehicle} canEdit={common.canEdit} resetAfterSave={!vehicle}>
      <FormFields disabled={!common.canEdit}>
        <FormGroup md={2} title="Generales">
          <FieldText<V> name="description" label="Descripción *" maxLength={120} placeholder="Ej. Tractocamión Kenworth T680" />
          <FieldText<V>
            name="code"
            label={common.autoCode ? "Código" : "Código *"}
            maxLength={20}
            placeholder={!vehicle && common.autoCode ? `Automático (${common.prefix}-00001)` : undefined}
            hint="Número económico o código interno"
          />
          <FieldSelect<V> name="branchId" label="Sucursal *" options={common.branches} hint="La flota es de toda la empresa; esto dice de qué sucursal es" />
          <FieldText<V> name="plate" label="Placa *" maxLength={12} hint="Sin guiones ni espacios" />
          <FieldText<V> name="brand" label="Marca" maxLength={60} />
          <FieldText<V> name="model" label="Modelo" maxLength={60} />
          <FieldNumber<V> name="year" label="Año del modelo" widget="integer" />
          <FieldText<V> name="color" label="Color" maxLength={40} />
          <FieldText<V> name="vin" label="Número de serie (VIN)" maxLength={30} />
        </FormGroup>
        <FormGroup md={2} title="Carta Porte" description="Datos que pide el SAT del vehículo (autotransporte).">
          <FieldSelect<V> name="vehicleConfig" label="Configuración vehicular" options={catalogs.vehicleConfigs} placeholder="Elige la configuración" />
          <FieldNumber<V> name="grossWeight" label="Peso bruto vehicular (toneladas)" decimals={2} />
          <FieldSelect<V> name="permitType" label="Tipo de permiso SCT" options={catalogs.permitTypes} placeholder="Elige el permiso" />
          <FieldText<V> name="permitNumber" label="Número de permiso SCT" maxLength={50} />
        </FormGroup>
        <FormGroup
          md={3}
          title="Seguros"
          description="La póliza de responsabilidad civil es obligatoria; la de carga y la de medio ambiente (materiales peligrosos), opcionales."
        >
          <FieldText<V> name="insurer" label="Aseguradora (resp. civil)" maxLength={80} />
          <FieldText<V> name="policyNumber" label="Póliza (resp. civil)" maxLength={40} />
          <FieldDate<V> name="policyExpires" label="Vence la póliza" />
          <FieldText<V> name="cargoInsurer" label="Aseguradora de carga" maxLength={80} />
          <FieldText<V> name="cargoPolicyNumber" label="Póliza de carga" maxLength={40} />
          <FieldDate<V> name="verificationExpires" label="Vence la verificación" />
          <FieldText<V> name="environmentalInsurer" label="Aseguradora medio ambiente" maxLength={80} />
          <FieldText<V> name="environmentalPolicyNumber" label="Póliza medio ambiente" maxLength={40} />
        </FormGroup>
        <FormGroup md={2} title="Propiedad y operación">
          <FieldSelect<V>
            name="ownership"
            label="Propiedad"
            options={[
              { value: "own", label: "Propio" },
              { value: "leased", label: "Arrendado" },
            ]}
          />
          <FieldNumber<V> name="capacityKg" label="Capacidad (kg)" decimals={0} />
          <ConditionalRender cond={ownership === "leased"}>
            <FieldText<V> name="lessorRfc" label="RFC del arrendador *" maxLength={13} />
            <FieldText<V> name="lessorName" label="Nombre del arrendador *" maxLength={254} />
          </ConditionalRender>
          <FieldNumber<V> name="capacityM3" label="Capacidad (m³)" decimals={2} />
          <FieldMany2one<V>
            name="defaultDriverId"
            label="Chofer habitual"
            options={drivers.map((item) => ({ value: item.id, label: `${item.code} · ${item.label}` }))}
            placeholder="Buscar chofer"
            hint="Se propone al hacer la Carta Porte"
          />
          <ConditionalRender cond={trailerRule !== "no"}>
            <FieldMany2many<V>
              name="defaultTrailerIds"
              label="Remolques habituales"
              options={trailers.map((item) => ({ value: item.id, label: `${item.code} · ${item.label}` }))}
              max={2}
              hint={trailerRule === "yes" ? "Esta configuración lleva remolque" : "Hasta 2"}
            />
          </ConditionalRender>
        </FormGroup>
        <FieldTextarea<V> name="notes" label="Notas" maxLength={1000} />
      </FormFields>
    </FormLayout>
  );
}

function TrailerForm({ trailer, catalogs, ...common }: Common & { trailer?: ITrailer; catalogs: IFleetCatalogs }) {
  const methods = useZodForm(trailerSchema, { defaultValues: toTrailerValues(trailer, common.defaultBranchId) });
  const showError = useActionError(methods.setError);
  const submit = useSubmit("trailers", trailer);
  type V = TrailerSchemaInput;
  return (
    <FormLayout methods={methods} onSubmit={(values) => submit(values, showError)} readMode={!!trailer} canEdit={common.canEdit} resetAfterSave={!trailer}>
      <FormFields disabled={!common.canEdit}>
        <FormGroup md={2}>
          <FieldText<V> name="description" label="Descripción *" maxLength={120} placeholder="Ej. Caja seca 53 pies" />
          <FieldText<V>
            name="code"
            label={common.autoCode ? "Código" : "Código *"}
            maxLength={20}
            placeholder={!trailer && common.autoCode ? `Automático (${common.prefix}-00001)` : undefined}
            hint="Número económico o código interno"
          />
          <FieldSelect<V> name="branchId" label="Sucursal *" options={common.branches} hint="La flota es de toda la empresa; esto dice de qué sucursal es" />
          <FieldSelect<V> name="subtype" label="Subtipo de remolque (Carta Porte)" options={catalogs.trailerSubtypes} placeholder="Elige el subtipo" />
          <FieldText<V> name="plate" label="Placa *" maxLength={12} hint="Sin guiones ni espacios" />
          <FieldText<V> name="brand" label="Marca" maxLength={60} />
          <FieldNumber<V> name="year" label="Año" widget="integer" />
        </FormGroup>
        <FieldTextarea<V> name="notes" label="Notas" maxLength={1000} />
      </FormFields>
    </FormLayout>
  );
}

function DriverForm({ driver, catalogs, users, ...common }: Common & { driver?: IDriver; catalogs: IFleetCatalogs; users: IDriverUser[] }) {
  const methods = useZodForm(driverSchema, { defaultValues: toDriverValues(driver, common.defaultBranchId) });
  const showError = useActionError(methods.setError);
  const submit = useSubmit("drivers", driver);
  type V = DriverSchemaInput;
  // Un usuario es un solo chofer: los que ya están ligados a otro no se ofrecen
  const userOptions = users.filter((user) => !user.driver || user.driver.id === driver?.id).map((user) => ({ value: user.id, label: user.name, hint: user.email }));
  if (driver?.userId && !userOptions.some((option) => option.value === driver.userId)) userOptions.push({ value: driver.userId, label: driver.userName ?? "Usuario desactivado", hint: "no disponible" });
  return (
    <FormLayout methods={methods} onSubmit={(values) => submit(values, showError)} readMode={!!driver} canEdit={common.canEdit} resetAfterSave={!driver}>
      <FormFields disabled={!common.canEdit}>
        <FormGroup md={2}>
          <FieldText<V> name="name" label="Nombre *" maxLength={120} />
          <FieldText<V>
            name="code"
            label={common.autoCode ? "Código" : "Código *"}
            maxLength={20}
            placeholder={!driver && common.autoCode ? `Automático (${common.prefix}-00001)` : undefined}
            hint="Número económico o código interno"
          />
          <FieldSelect<V> name="branchId" label="Sucursal *" options={common.branches} hint="La flota es de toda la empresa; esto dice de qué sucursal es" />
          <FieldMany2one<V>
            name="userId"
            label="Usuario del ERP"
            options={userOptions}
            allowClear
            placeholder="Buscar usuario"
            hint="Con el que entra a Mis entregas (Logística) en su celular"
          />
          <FieldText<V> name="rfc" label="RFC" maxLength={13} hint="Lo pide la Carta Porte (figura de transporte)" />
          <FieldText<V> name="phone" label="Teléfono" maxLength={30} inputMode="tel" />
          <FieldText<V> name="email" label="Correo" maxLength={120} inputMode="email" hint="Para mandarle el PDF de la Carta Porte" />
          <FieldText<V> name="licenseNumber" label="Licencia federal" maxLength={20} />
          <FieldSelect<V> name="licenseType" label="Tipo de licencia" options={catalogs.licenseTypes} placeholder="Elige el tipo" />
          <FieldDate<V> name="licenseExpires" label="Vence la licencia" />
          <FieldBoolean<V> name="external" label="Chofer externo" variant="toggle" hint="No es empleado de la empresa" />
        </FormGroup>
        <FieldTextarea<V> name="notes" label="Notas" maxLength={1000} />
      </FormFields>
    </FormLayout>
  );
}

/** Alta y ficha de un vehículo, remolque o chofer. */
export default function FleetForm({
  kind,
  record,
  can,
  catalogs,
  drivers = [],
  trailers = [],
  users = [],
  branches,
  defaultBranchId,
  autoCode,
  prefix,
}: {
  kind: FleetKind;
  record?: IFleetRecord;
  can: FleetCan;
  catalogs: IFleetCatalogs;
  drivers?: IFleetOption[];
  trailers?: IFleetOption[];
  users?: IDriverUser[];
  branches: { value: string; label: string }[];
  defaultBranchId: string;
  autoCode: boolean;
  prefix: string;
}) {
  const common: Common = { branches, defaultBranchId, canEdit: record ? can.update : can.create, autoCode, prefix };
  return (
    <>
      {record && <RecordHeader kind={kind} record={record} can={can} />}
      {kind === "vehicles" ? (
        <VehicleForm {...common} vehicle={record as IVehicle | undefined} catalogs={catalogs} drivers={drivers} trailers={trailers} />
      ) : kind === "trailers" ? (
        <TrailerForm {...common} trailer={record as ITrailer | undefined} catalogs={catalogs} />
      ) : (
        <DriverForm {...common} driver={record as IDriver | undefined} catalogs={catalogs} users={users} />
      )}
      {!record && <p className="text-base-content/60 mt-2 text-xs">{FLEET_TEXTS[kind].one}: los datos de Carta Porte se pueden completar después.</p>}
    </>
  );
}
