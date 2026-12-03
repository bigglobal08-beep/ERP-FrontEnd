"use client";

import { FlaskConical, PlugZap, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldFile from "@/components/ui/form/FieldFile";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalConfirm, modalWarning } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import { TAX_REGIMES } from "@/lib/companies/interface";
import {
  SW_ENVIRONMENTS,
  swEnvironmentUrl,
  type ISwSapienSettings,
} from "@/lib/swSapien/interface";
import {
  FISCAL_NONE,
  swSapienSchema,
  toSwSapienValues,
  type SwSapienSchemaType,
} from "@/schemas/swSapien.schema";

type Values = SwSapienSchemaType;

const taxOptions = [{ value: FISCAL_NONE, label: "Sin definir" }, ...TAX_REGIMES];
const environmentOptions = SW_ENVIRONMENTS.map(({ value, label }) => ({ value, label }));

const tabs = [
  { id: "connection", label: "Conexión" },
  { id: "issuer", label: "Datos del emisor" },
  { id: "csd", label: "Certificado (CSD)" },
];

// Configuración del PAC con el que GI Administración timbra sus facturas.
// Por ahora solo la interfaz: el guardado se conecta cuando exista la ruta en el back.
export default function SwSapienSettings({
  settings,
  canEdit = true,
}: {
  settings?: ISwSapienSettings | null;
  canEdit?: boolean;
}) {
  const [tab, setTab] = useState("connection");
  const methods = useZodForm(swSapienSchema(settings), {
    defaultValues: toSwSapienValues(settings),
  });
  const environment = useWatch({ control: methods.control, name: "environment" });
  const isProduction = environment === "production";
  const configured = !!settings?.user && !!settings.csd.certificateNumber;

  const onSubmit = async () => {
    if (!(await modalConfirm("¿Seguro que quieres guardar la configuración de SW sapien?"))) {
      return false;
    }
    // Pendiente: llamar a la server action cuando exista la ruta del back
    await modalWarning("La vista está lista, pero el guardado todavía no está conectado al back.");
    return false;
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-box border-base-300 flex flex-wrap items-center gap-3 border p-4">
        <div className="bg-primary/10 text-primary rounded-field flex size-10 items-center justify-center">
          <PlugZap className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">SW sapien · Timbrado de CFDI 4.0</h2>
          <p className="text-base-content/60 text-sm">
            Cuenta con la que GI Administración factura sus servicios a las empresas.
          </p>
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
        <div role="tablist" className="tabs tabs-border mb-3 flex-nowrap overflow-x-auto">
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

        <fieldset disabled={!canEdit} className="min-w-0">
          {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
          <div className={tab === "connection" ? "flex flex-col gap-4" : "hidden"}>
            <FormGroup md={2}>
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
                  timbre real. Usa las credenciales y el CSD reales de GI Administración.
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
              description="Datos de GI Administración tal como aparecen en su constancia de situación fiscal."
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

          <div className={tab === "csd" ? "flex flex-col gap-4" : "hidden"}>
            <ConditionalRender cond={!!settings?.csd.certificateNumber}>
              <dl className="rounded-box border-base-300 grid gap-4 border p-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-base-content/60 text-xs">Número de certificado</dt>
                  <dd className="font-medium break-words">{settings?.csd.certificateNumber}</dd>
                </div>
                <div>
                  <dt className="text-base-content/60 text-xs">Vigente hasta</dt>
                  <dd className="font-medium">{settings?.csd.validUntil ?? "—"}</dd>
                </div>
              </dl>
            </ConditionalRender>
            <FormGroup
              title={settings?.csd.certificateNumber ? "Reemplazar certificado" : "Certificado de Sello Digital"}
              description="El CSD lo emite el SAT y no es la e.firma. Se suben juntos el .cer, el .key y la contraseña de la llave."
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

        <ConditionalRender cond={canEdit}>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {/* Pendiente: probar la conexión cuando exista la ruta del back */}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled
              title="Disponible cuando se conecte el back"
            >
              <PlugZap className="size-4" />
              Probar conexión
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Guardar configuración
            </button>
          </div>
        </ConditionalRender>
      </FormLayout>
    </div>
  );
}
