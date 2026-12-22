"use client";

import { Check, Copy, PackageCheck, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { returnDevice } from "@/app/actions/devices-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FormLayout from "@/components/ui/form/FormLayout";
import TopError from "@/components/ui/form/TopError";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import { assigneeName, DEVICE_STATUS_LABELS, type IDevice, type IDeviceCredentials } from "@/lib/adminEmployees/devices";
import { formatShortDate } from "@/lib/adminEmployees/interface";
import { returnSchema, type ReturnSchemaInput } from "@/schemas/device.schema";

const RETURN_OPTIONS = [
  { value: "keep", label: "Sin cambio" },
  { value: "inactive", label: DEVICE_STATUS_LABELS.inactive },
  { value: "repair", label: DEVICE_STATUS_LABELS.repair },
  { value: "retired", label: DEVICE_STATUS_LABELS.retired },
];

/** Recoger: cierra la asignación actual (hoy si no hay fecha) y opcionalmente cambia el estado del equipo. */
export function ReturnDeviceDialog({ device, today, onClose }: { device: IDevice; today: string; onClose: () => void }) {
  const router = useRouter();
  const methods = useZodForm(returnSchema, { defaultValues: { returnedAt: null, status: "keep" } });
  const [topError, setTopError] = useState<string | null>(null);
  const current = device.current;

  const onSubmit = async (values: ReturnSchemaInput) => {
    const date = formatShortDate(values.returnedAt || today);
    const retire = values.status === "retired" ? " y quedará de baja: ya no se podrá asignar" : "";
    const ok = await modalConfirm(`${device.name} se recogerá el ${date}${retire}.`, {
      title: "¿Recoger el dispositivo?",
      confirmText: "Recoger",
    });
    if (!ok) return false;
    setTopError(null);
    const res = await withLoading(
      returnDevice(device.id, { returnedAt: values.returnedAt || null, ...(values.status !== "keep" ? { status: values.status } : {}) }),
      "Recogiendo dispositivo...",
    );
    if (res.success) {
      onClose();
      router.refresh();
      await modalSuccess(res.message);
      return;
    }
    if (res.status === 400 && res.fieldErrors?.length) {
      for (const error of res.fieldErrors) {
        if (error.field === "returnedAt") methods.setError("returnedAt", { type: "server", message: error.message });
        else if (error.field === "status") methods.setError("status", { type: "server", message: error.message });
      }
      const others = res.fieldErrors.filter((error) => error.field !== "returnedAt" && error.field !== "status");
      setTopError(others.length ? others.map((error) => error.message).join(" ") : null);
      return false;
    }
    if (res.status === 400) {
      setTopError(res.message);
      return false;
    }
    if (res.status === 409 || res.status === 403) router.refresh();
    await modalError(res.message);
    return false;
  };

  return (
    <FormDialog title={`Recoger · ${device.name}`} onClose={onClose}>
      <TopError message={topError} />
      {current && (
        <p className="mb-2 text-sm">
          <span className="text-base-content/70">Lo tiene </span>
          <span className="font-medium">{assigneeName(current)}</span>
          <span className="text-base-content/70"> desde el {formatShortDate(current.assignedAt)}.</span>
        </p>
      )}
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldDate<ReturnSchemaInput>
          name="returnedAt"
          label="Fecha"
          max={today}
          min={current?.assignedAt}
          placeholder={`Hoy (${formatShortDate(today)})`}
        />
        <FieldSelect<ReturnSchemaInput> name="status" label="¿Cómo queda?" options={RETURN_OPTIONS} />
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-neutral btn-sm">
            <PackageCheck className="size-4" aria-hidden="true" />
            Recoger
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      await modalError("No se pudo copiar. Selecciona el texto y cópialo a mano.");
    }
  };
  return (
    <button type="button" className="btn btn-ghost btn-xs" aria-label={`Copiar ${label}`} onClick={copy}>
      {copied ? <Check className="text-success size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
    </button>
  );
}

function SecretRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="border-base-300 flex items-center justify-between gap-2 border-b py-2 last:border-b-0">
      <div className="min-w-0">
        <span className="text-base-content/60 block text-xs">{label}</span>
        {value ? (
          <span className="font-mono text-sm break-all select-all">{value}</span>
        ) : (
          <span className="text-base-content/50 text-sm">Sin guardar</span>
        )}
      </div>
      {value && <CopyButton value={value} label={label} />}
    </div>
  );
}

/**
 * Ver contraseñas: llegan ya pedidas (cada consulta queda en la bitácora) y solo viven en el estado de quien abre
 * este modal; al cerrarlo se descartan.
 */
export function DeviceCredentialsDialog({
  name,
  data,
  onClose,
}: {
  name: string;
  data: IDeviceCredentials;
  onClose: () => void;
}) {
  return (
    <FormDialog title={`Contraseñas · ${name}`} onClose={onClose}>
      <div role="status" className="alert alert-warning alert-soft mb-3 text-sm">
        <ShieldAlert className="size-4" aria-hidden="true" />
        <span>Esta consulta queda registrada.</span>
      </div>
      <div className="flex flex-col gap-3">
        <section>
          <h3 className="mb-1 text-sm font-semibold">Equipo</h3>
          <SecretRow label="Usuario administrador" value={data.adminUser} />
          <SecretRow label="Contraseña del administrador" value={data.adminPassword} />
          <SecretRow label="Usuario" value={data.user} />
          <SecretRow label="Contraseña del usuario" value={data.userPassword} />
        </section>
        {data.assignment && (
          <section>
            <h3 className="mb-1 text-sm font-semibold">Asignación actual</h3>
            <SecretRow label="Cuenta" value={data.assignment.accountEmail} />
            <SecretRow label="Contraseña del correo" value={data.assignment.emailPassword} />
            <SecretRow label="PIN" value={data.assignment.pin} />
          </section>
        )}
      </div>
      <div className="mt-3 flex justify-end">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          Cerrar
        </button>
      </div>
    </FormDialog>
  );
}
