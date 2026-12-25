"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { createDevice, updateDevice } from "@/app/actions/devices-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldTags from "@/components/ui/form/FieldTags";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormGroup, { FormCol } from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  DEVICE_OS,
  DEVICE_OS_LABELS,
  DEVICE_STATUS_LABELS,
  DEVICE_STATUSES,
  DEVICE_TYPE_LABELS,
  DEVICE_TYPES,
  hasComputerSpecs,
  hasImei,
  type IDevice,
} from "@/lib/adminEmployees/devices";
import { deviceHref, DEVICES_PATH } from "@/lib/adminEmployees/routes";
import {
  deviceSchema,
  newNetwork,
  toCreateDeviceInput,
  toDeviceValues,
  toUpdateDeviceInput,
  type DeviceSchemaInput,
  type DeviceSchemaType,
} from "@/schemas/device.schema";
import FieldSecret from "./FieldSecret";

type Values = DeviceSchemaInput;

const TYPE_OPTIONS = DEVICE_TYPES.map((value) => ({ value, label: DEVICE_TYPE_LABELS[value] }));
const STATUS_OPTIONS = DEVICE_STATUSES.map((value) => ({ value, label: DEVICE_STATUS_LABELS[value] }));
const OS_OPTIONS = DEVICE_OS.map((value) => ({ value, label: DEVICE_OS_LABELS[value] }));

/** Interfaces de red como tarjetas (8 campos no caben en una tabla en pantallas chicas). */
function NetworkFields() {
  const { control } = useFormContext<Values>();
  const { fields, append, remove } = useFieldArray({ control, name: "network", keyName: "_key" });
  return (
    <section className="flex flex-col gap-3">
      {/* Mismo encabezado que los FormGroup de las otras secciones */}
      <div className="border-base-300 flex flex-wrap items-center justify-between gap-2 border-b pb-1">
        <h3 className="text-base font-semibold">Red</h3>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={fields.length >= 20}
          onClick={() => append(newNetwork())}
        >
          <Plus className="size-4" aria-hidden="true" />
          Agregar interfaz
        </button>
      </div>
      {!fields.length && <p className="text-base-content/60 text-sm">Sin interfaces de red.</p>}
      {fields.map((field, index) => (
        <div key={field._key} className="border-base-300 rounded-box border p-3">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-sm font-medium">Interfaz {index + 1}</span>
            <button
              type="button"
              className="btn btn-ghost btn-xs text-error"
              aria-label={`Quitar la interfaz ${index + 1}`}
              onClick={() => remove(index)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
          <FormGroup md={2} lg={4}>
            <FieldText<Values>
              name={`network.${index}.description`}
              label="Descripción"
              maxLength={100}
              placeholder="Ej. Ethernet, Wi-Fi"
            />
            <FieldText<Values> name={`network.${index}.mac`} label="MAC" maxLength={40} />
            <FieldText<Values> name={`network.${index}.ip`} label="IP" maxLength={60} />
            <FieldText<Values> name={`network.${index}.hostname`} label="Hostname" maxLength={100} />
            <FieldText<Values> name={`network.${index}.gateway`} label="Gateway" maxLength={60} />
            <FieldTags<Values>
              name={`network.${index}.dns`}
              label="DNS"
              maxTags={10}
              maxLength={60}
              placeholder="Escribe y da Enter"
            />
            <FieldText<Values> name={`network.${index}.vlan`} label="VLAN" maxLength={20} />
            <FieldText<Values> name={`network.${index}.port`} label="Puerto" maxLength={20} />
          </FormGroup>
        </div>
      ))}
    </section>
  );
}

/**
 * Alta y edición de un dispositivo por secciones. En edición solo se manda lo que cambió; las contraseñas guardadas
 * no se ven: se cambian o se quitan.
 */
export default function DeviceForm({ device }: { device?: IDevice }) {
  const router = useRouter();
  const saved = { adminPassword: !!device?.credentials.hasAdminPassword, userPassword: !!device?.credentials.hasUserPassword };
  const methods = useZodForm(deviceSchema(saved), { defaultValues: toDeviceValues(device) });
  // 409 de serie repetida: llega con su campo (specs.serialNumber) y se marca igual que un error de validación
  const showError = useActionError(methods.setError);
  const type = useWatch({ control: methods.control, name: "type" });
  const computer = hasComputerSpecs(type || null);

  const onSubmit = async (values: DeviceSchemaType) => {
    if (device) {
      const changes = toUpdateDeviceInput(values, device);
      if (!Object.keys(changes).length) {
        router.push(deviceHref(device.id));
        return;
      }
      const res = await withLoading(updateDevice(device.id, changes), "Guardando dispositivo...");
      if (!res.success) {
        await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
        return false;
      }
      await modalSuccess(res.message);
      router.push(deviceHref(device.id));
      return;
    }
    const res = await withLoading(createDevice(toCreateDeviceInput(values)), "Guardando dispositivo...");
    if (!res.success) {
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    await modalSuccess(res.message);
    router.push(res.data?.id ? deviceHref(res.data.id) : DEVICES_PATH);
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} className="flex flex-col gap-6">
      <FormGroup title="General" md={3}>
        <FieldText<Values> name="name" label="Nombre *" maxLength={120} placeholder="Ej. Laptop de Ventas 3" />
        <FieldSelect<Values> name="type" label="Tipo *" options={TYPE_OPTIONS} placeholder="Elige el tipo" />
        <FieldSelect<Values>
          name="status"
          label="Estado *"
          options={STATUS_OPTIONS}
          info="Solo los activos aportan su celular, extensión y correo al Directorio. Uno asignado no se da de baja: primero se recoge."
        />
        <FormCol md={2}>
          <FieldTextarea<Values> name="notes" label="Notas" maxLength={1000} rows={2} />
        </FormCol>
      </FormGroup>

      <FormGroup title="Especificaciones" md={2} lg={3}>
        <FieldText<Values> name="specs.brand" label="Marca *" maxLength={80} />
        <FieldText<Values> name="specs.model" label="Modelo *" maxLength={80} />
        <FieldText<Values> name="specs.serialNumber" label="Número de serie" maxLength={80} info="Único en la empresa." />
        <ConditionalRender cond={hasImei(type || null)}>
          <FieldText<Values> name="specs.imei" label="IMEI" maxLength={30} inputMode="numeric" />
        </ConditionalRender>
        <FieldNumber<Values> name="specs.value" label="Valor" widget="monetary" info="En pesos." />
        <FieldDate<Values> name="specs.purchaseDate" label="Fecha de compra" />
        <FieldDate<Values> name="specs.warrantyExpiration" label="Vencimiento de garantía" />
        <ConditionalRender cond={computer}>
          <FieldText<Values> name="specs.processor" label="Procesador" maxLength={100} />
          <FieldText<Values> name="specs.ram" label="RAM" maxLength={40} placeholder="Ej. 16 GB" />
          <FieldText<Values> name="specs.storage" label="Almacenamiento" maxLength={60} placeholder="Ej. 512 GB SSD" />
          <FieldSelect<Values> name="specs.os" label="Sistema operativo" options={OS_OPTIONS} placeholder="Sin especificar" />
          <FieldText<Values> name="specs.osVersion" label="Versión del sistema" maxLength={60} />
          <FieldText<Values> name="specs.deviceId" label="Id de dispositivo" maxLength={100} />
          <FieldText<Values> name="specs.productId" label="Id de producto" maxLength={100} />
          <FieldText<Values> name="specs.architecture" label="Arquitectura" maxLength={40} placeholder="Ej. 64 bits" />
          <FieldText<Values> name="specs.graphicCard" label="Tarjeta de video" maxLength={100} />
        </ConditionalRender>
        <FormCol md={2}>
          <FieldTextarea<Values>
            name="specs.condition"
            label="Estado físico"
            maxLength={500}
            rows={2}
            info="Notas del estado físico del equipo."
          />
        </FormCol>
      </FormGroup>

      <NetworkFields />

      <FormGroup title="Accesos" md={2}>
        <FieldText<Values> name="credentials.adminUser" label="Usuario administrador" maxLength={100} autoComplete="off" />
        <FieldSecret<Values>
          name="credentials.adminPassword"
          modeName="credentials.adminPasswordMode"
          label="Contraseña del administrador"
          saved={saved.adminPassword}
          maxLength={200}
          info="Se guarda cifrada. Solo la ve quien tiene el permiso Contraseñas de dispositivos."
        />
        <FieldText<Values> name="credentials.user" label="Usuario" maxLength={100} autoComplete="off" />
        <FieldSecret<Values>
          name="credentials.userPassword"
          modeName="credentials.userPasswordMode"
          label="Contraseña del usuario"
          saved={saved.userPassword}
          maxLength={200}
        />
      </FormGroup>

      <div className="flex flex-wrap justify-end gap-2">
        <Link href={device ? deviceHref(device.id) : DEVICES_PATH} className="btn btn-ghost btn-sm">
          Cancelar
        </Link>
        <button type="submit" className="btn btn-neutral btn-sm">
          <Save className="size-4" aria-hidden="true" />
          Guardar
        </button>
      </div>
    </FormLayout>
  );
}
