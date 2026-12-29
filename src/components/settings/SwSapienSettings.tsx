"use client";

import { FileCheck2, FlaskConical, PlugZap, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import IconLabel from "@/components/ui/IconLabel";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldFile from "@/components/ui/form/FieldFile";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import CfdisPanel from "./CfdisPanel";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { TAX_REGIMES } from "@/lib/companies/interface";
import {
  BILLING_PROVIDERS,
  SW_ENVIRONMENTS,
  swEnvironmentUrl,
  type BillingActions,
  type ISwSapienSettings,
} from "@/lib/swSapien/interface";
import {
  FISCAL_NONE,
  swSapienSchema,
  toSaveBillingInput,
  toSwSapienValues,
  type SwSapienSchemaType,
} from "@/schemas/swSapien.schema";

type Values = SwSapienSchemaType;

const taxOptions = [{ value: FISCAL_NONE, label: "Sin definir" }, ...TAX_REGIMES];
const environmentOptions = SW_ENVIRONMENTS.map(({ value, label }) => ({ value, label }));
const providerOptions = BILLING_PROVIDERS.map(({ value, label }) => ({ value, label }));

const baseTabs = [
  { id: "connection", label: "Conexión" },
  { id: "issuer", label: "Datos del emisor" },
  { id: "csd", label: "Certificado (CSD)" },
];
// Las facturas solo existen después de guardar la configuración
const cfdisTab = { id: "cfdis", label: "Facturas" };

// Errores del back sobre el CSD: se marcan en el campo de archivo correspondiente
const mapField = (field: string) =>
  ({
    b64Cer: "csd.certificate",
    b64Key: "csd.privateKey",
    password: "password",
  })[field] ?? field;

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleDateString("es-MX", { dateStyle: "long", timeZone: "America/Mexico_City" }) : "—";

// Configuración del proveedor de timbrado (PAC). Se usa en tres lugares, cada uno con sus server actions:
// GI Administración (factura el ERP a las empresas), una empresa desde el panel admin y el dueño de la
// empresa desde Ajustes › Timbrado fiscal (las dos últimas: facturación a su cartera de clientes).
// El CSD se sube aparte del resto: va directo a la cuenta del proveedor y el ERP no guarda la llave privada.
// La página lo monta con key={updatedAt}: al guardar se vuelve a montar con lo guardado.
// Permisos (el back también los valida): crear la primera vez y cambiar lo que ya existe se revisan por
// separado para la configuración y para el CSD.
export default function SwSapienSettings({
  settings,
  canCreate,
  canUpdate,
  actions,
  description,
}: {
  settings?: ISwSapienSettings | null;
  canCreate: boolean;
  canUpdate: boolean;
  actions: BillingActions;
  // Para qué es esta cuenta, en el encabezado
  description: string;
}) {
  const canSave = settings ? canUpdate : canCreate;
  const canSetCsd = settings?.csd ? canUpdate : canCreate;
  // El CSD se sube a la cuenta guardada: sin configuración todavía, primero hay que poder guardarla
  const canSubmit = canSave || (!!settings && canSetCsd);
  const router = useRouter();
  const [tab, setTab] = useState("connection");
  // Sube después de timbrar una factura de prueba para que la pestaña Facturas vuelva a cargar
  const [cfdisReload, setCfdisReload] = useState(0);
  const tabs = settings ? [...baseTabs, cfdisTab] : baseTabs;
  const methods = useZodForm(swSapienSchema(settings), {
    defaultValues: toSwSapienValues(settings),
  });
  const environment = useWatch({ control: methods.control, name: "environment" });
  const isProduction = environment === "production";
  const configured = !!settings?.hasPassword && !!settings.csd;
  const showError = useActionError(methods.setError, mapField);

  const onSubmit = async (values: Values) => {
    const withCsd = canSetCsd && !!values.csd.certificate;
    if (!canSave && !withCsd) {
      await modalError("Sube el .cer, el .key y su contraseña para cargar el CSD.");
      return false;
    }
    const message = withCsd
      ? "¿Seguro que quieres guardar la configuración y subir el CSD a SW sapien?"
      : "¿Seguro que quieres guardar la configuración de SW sapien?";
    if (!(await modalConfirm(message))) return false;

    // Sin permiso para editar la configuración solo se sube el CSD
    const saved = canSave
      ? await withLoading(actions.save(toSaveBillingInput(values)), "Guardando configuración...")
      : null;
    if (saved && !saved.success) {
      await showError(saved);
      return false;
    }

    if (withCsd) {
      // El back revisa que el CSD sea del RFC del emisor que se acaba de guardar
      const formData = new FormData();
      formData.append("certificate", values.csd.certificate as File);
      formData.append("privateKey", values.csd.privateKey as File);
      formData.append("keyPassword", values.csd.keyPassword);
      const csd = await withLoading(actions.uploadCsd(formData), "Subiendo CSD a SW sapien...");
      if (!csd.success) {
        await modalError(
          saved ? `La configuración se guardó, pero el CSD no se pudo cargar. ${csd.message}` : csd.message,
        );
        if (saved) router.refresh();
        return false;
      }
    }

    await modalSuccess(
      saved && withCsd
        ? "Configuración guardada y CSD cargado correctamente"
        : (saved?.message ?? "CSD cargado correctamente en SW sapien"),
    );
    router.refresh();
  };

  // Factura de prueba: solo en Pruebas, con CSD y con permiso de editar (el back lo valida igual)
  const canTestStamp = settings?.environment === "test" && !!settings.csd && canUpdate;

  const onTestStamp = async () => {
    const confirmed = await modalConfirm(
      "Se timbrará una factura de prueba de $116.00 al receptor de prueba del SAT. Gasta 1 timbre de prueba.",
      { title: "¿Timbrar factura de prueba?" },
    );
    if (!confirmed) return;

    const res = await withLoading(actions.testStamp(), "Timbrando factura de prueba...");
    if (!res.success || !res.data) {
      await modalError(res.message);
      return;
    }
    // Descarga el XML timbrado para revisarlo
    const { uuid, series, folio, xml } = res.data;
    const url = URL.createObjectURL(new Blob([xml], { type: "application/xml" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${series}-${folio}-${uuid}.xml`;
    link.click();
    URL.revokeObjectURL(url);
    setCfdisReload((value) => value + 1);
    await modalSuccess(`Factura ${series}-${folio} timbrada. UUID: ${uuid}. Se descargó su XML.`);
  };

  // Usa lo guardado, no lo que esté en pantalla sin guardar
  const onTest = async () => {
    const res = await withLoading(actions.test(), "Probando conexión con SW sapien...");
    if (res.success) await modalSuccess(res.message);
    else await modalError(res.message);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-box border-base-300 flex flex-wrap items-center gap-3 border p-4">
        <div className="bg-primary/10 text-primary rounded-field flex size-10 items-center justify-center">
          <PlugZap className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">SW sapien · Timbrado de CFDI 4.0</h2>
          <p className="text-base-content/60 text-sm">{description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`badge badge-soft badge-sm ${configured ? "badge-success" : "badge-neutral"}`}>
            {configured ? "Configurada" : "Sin configurar"}
          </span>
          <span className={`badge badge-soft badge-sm ${isProduction ? "badge-error" : "badge-warning"}`}>
            {isProduction ? "Producción" : "Pruebas"}
          </span>
        </div>
      </section>

      <FormLayout methods={methods} onSubmit={onSubmit}>
        <div role="tablist" className="tabs tabs-border mb-3 shrink-0 flex-nowrap overflow-x-auto">
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`tab whitespace-nowrap ${tab === id ? "tab-active" : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <ConditionalRender cond={!canSubmit}>
          <div role="alert" className="alert alert-soft mb-3 text-sm">
            <span>
              {settings
                ? "Solo puedes consultar esta configuración: no tienes permiso para editarla."
                : "Todavía no hay configuración y no tienes permiso para definirla."}
            </span>
          </div>
        </ConditionalRender>

        <fieldset disabled={!canSave} className="min-w-0">
          {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
          <div className={tab === "connection" ? "flex flex-col gap-4" : "hidden"}>
            <FormGroup md={2}>
              <FieldSelect<Values>
                name="provider"
                label="Proveedor de timbrado (PAC)"
                options={providerOptions}
                hint="Por ahora solo SW sapien"
              />
              <FieldRadio<Values>
                name="environment"
                label="Ambiente"
                options={environmentOptions}
                variant="buttons"
                orientation="horizontal"
                hint={swEnvironmentUrl(environment)}
              />
            </FormGroup>

            <ConditionalRender cond={isProduction}>
              <div role="alert" className="alert alert-error alert-soft text-sm">
                <ShieldCheck className="size-4" />
                <span>
                  En producción las facturas tienen validez fiscal ante el SAT y cada timbrado consume un
                  timbre real. Usa las credenciales y el CSD reales del emisor.
                </span>
              </div>
            </ConditionalRender>
            <ConditionalRender cond={!isProduction}>
              <div role="alert" className="alert alert-warning alert-soft text-sm">
                <FlaskConical className="size-4" />
                <span>
                  En pruebas las facturas no tienen validez fiscal. Usa el usuario de pruebas y los CSD de
                  prueba del portal de desarrolladores de SW.
                </span>
              </div>
            </ConditionalRender>

            <FormGroup title="Cuenta de SW sapien" md={2}>
              <FieldText<Values>
                name="user"
                type="email"
                label="Usuario (correo) *"
                autoComplete="off"
              />
              <FieldText<Values>
                name="password"
                type="password"
                label={settings?.hasPassword ? "Contraseña" : "Contraseña *"}
                autoComplete="new-password"
                placeholder={settings?.hasPassword ? "Guardada · escribe solo para cambiarla" : ""}
              />
            </FormGroup>
          </div>

          <div className={tab === "issuer" ? "flex flex-col gap-4" : "hidden"}>
            <FormGroup
              title="Emisor"
              description="Datos del emisor tal como aparecen en su constancia de situación fiscal."
              md={2}
            >
              <FieldText<Values> name="issuer.rfc" label="RFC *" maxLength={13} />
              <FieldText<Values> name="issuer.businessName" label="Razón social *" />
              <FieldSelect<Values> name="issuer.taxRegime" label="Régimen fiscal *" options={taxOptions} />
              <FieldText<Values>
                name="issuer.zipCode"
                label="Código postal de expedición *"
                inputMode="numeric"
                maxLength={5}
              />
            </FormGroup>
            <FormGroup title="Folios" md={2}>
              <FieldText<Values> name="issuer.series" label="Serie" hint="Opcional, por ejemplo GIA" maxLength={25} />
              <FieldNumber<Values> name="issuer.nextFolio" label="Siguiente folio *" widget="integer" />
            </FormGroup>
            <FormGroup title="Envío">
              <FieldBoolean<Values>
                name="sendEmailToCustomer"
                label="Enviar el XML y el PDF al correo de facturación de la empresa"
                variant="toggle"
              />
            </FormGroup>
          </div>
        </fieldset>

        {/* El CSD tiene su propio permiso: el primero pide create y reemplazarlo pide update */}
        <fieldset disabled={!canSetCsd || (!settings && !canSave)} className="min-w-0">
          <div className={tab === "csd" ? "flex flex-col gap-4" : "hidden"}>
            <ConditionalRender cond={!!settings?.csd}>
              <dl className="rounded-box border-base-300 grid gap-4 border p-4 sm:grid-cols-3">
                <div className="min-w-0">
                  <dt className="text-base-content/60 text-xs"><IconLabel>Número de certificado</IconLabel></dt>
                  <dd className="font-medium break-words">{settings?.csd?.certificateNumber}</dd>
                </div>
                <div>
                  <dt className="text-base-content/60 text-xs"><IconLabel>RFC</IconLabel></dt>
                  <dd className="font-medium">{settings?.csd?.rfc}</dd>
                </div>
                <div>
                  <dt className="text-base-content/60 text-xs"><IconLabel>Vigente hasta</IconLabel></dt>
                  <dd className="font-medium">{formatDate(settings?.csd?.validUntil ?? null)}</dd>
                </div>
              </dl>
            </ConditionalRender>
            <FormGroup
              title={settings?.csd ? "Reemplazar certificado" : "Certificado de Sello Digital"}
              description="El CSD lo emite el SAT y no es la e.firma. Se sube directo a la cuenta de SW sapien junto con el .key y la contraseña de la llave; el ERP no guarda la llave. Debe ser del RFC del emisor. Es opcional al guardar: puedes subirlo después."
              md={2}
            >
              <FieldFile<Values>
                name="csd.certificate"
                label="Certificado (.cer)"
                accept=".cer"
                hint="Archivo .cer del CSD"
              />
              <FieldFile<Values>
                name="csd.privateKey"
                label="Llave privada (.key)"
                accept=".key"
                hint="Archivo .key del CSD"
              />
              <FieldText<Values>
                name="csd.keyPassword"
                type="password"
                label="Contraseña de la llave privada"
                autoComplete="new-password"
              />
            </FormGroup>
          </div>
        </fieldset>

        <ConditionalRender cond={canSubmit && tab !== "cfdis"}>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {/* Prueba lo guardado: primero hay que guardar la cuenta */}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={!settings?.hasPassword}
              title={settings?.hasPassword ? "Prueba la cuenta guardada (no gasta timbres)" : "Guarda la configuración primero"}
              onClick={onTest}
            >
              <PlugZap className="size-4" />
              Probar conexión
            </button>
            <ConditionalRender cond={canTestStamp}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                title="Timbra una factura de prueba con lo guardado (gasta 1 timbre de prueba)"
                onClick={onTestStamp}
              >
                <FileCheck2 className="size-4" />
                Timbrar factura de prueba
              </button>
            </ConditionalRender>
            <button type="submit" className="btn btn-primary btn-sm">
              Guardar configuración
            </button>
          </div>
        </ConditionalRender>
      </FormLayout>

      {/* Fuera del formulario: el diálogo de cancelación tiene su propio <form> */}
      <ConditionalRender cond={!!settings}>
        <div className={tab === "cfdis" ? "" : "hidden"}>
          <CfdisPanel
            actions={actions}
            canCancel={canUpdate}
            active={tab === "cfdis"}
            reloadKey={cfdisReload}
          />
        </div>
      </ConditionalRender>
    </div>
  );
}
