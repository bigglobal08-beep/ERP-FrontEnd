"use client";

import { MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { createClient, updateClient } from "@/app/actions/clients-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldRecordList from "@/components/ui/form/FieldRecordList";
import FieldsAddress from "@/components/ui/form/FieldsAddress";
import FieldsFiscal from "@/components/ui/form/FieldsFiscal";
import FieldTags from "@/components/ui/form/FieldTags";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs from "@/components/ui/form/FormTabs";
import CreditHistory from "@/components/ui/history/CreditHistory";
import { modalPrompt, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ITenantUserOption } from "@/lib/branches/interface";
import type { ClientLabels, IClient } from "@/lib/clients/interface";
import { clientHref, CLIENTS_PATH } from "@/lib/clients/routes";
import { PAYMENT_FORMS, PAYMENT_METHODS } from "@/lib/sat/catalogs";
import { taxOption, type ITax } from "@/lib/taxes/interface";
import { formatAddress, toAddressValues, type IAddress } from "@/schemas/address.schema";
import { clientSchema, toClientInput, toClientValues, type ClientSchemaInput, type ClientSchemaType } from "@/schemas/client.schema";

type Values = ClientSchemaInput;

const TABS = [
  { id: "general", label: "Información general" },
  { id: "fiscal", label: "Datos fiscales" },
  { id: "sales", label: "Ventas y crédito" },
  { id: "contacts", label: "Contactos" },
  { id: "delivery", label: "Domicilios de entrega" },
];

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" }).format(new Date(value));

const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

/**
 * Alta y ficha de un cliente. Datos fiscales opcionales (al facturar se piden completos). Un RFC que ya tiene otro
 * cliente se guarda con un aviso. Código vacío = el siguiente consecutivo (CLI-00001).
 */
export default function ClientForm({
  client,
  labels,
  users,
  canEdit,
  fieldAccess,
  shippingMethods = [],
  taxes = [],
}: {
  client?: IClient;
  labels: ClientLabels;
  // Formas de envío de Configuración de Ventas (vacío sin el módulo de Ventas: no se muestra el campo)
  shippingMethods?: { id: string; name: string; active: boolean }[];
  // Usuarios activos para elegir el vendedor
  users: ITenantUserOption[];
  canEdit: boolean;
  fieldAccess?: FieldAccess;
  /** Impuestos del catálogo: de ellos se ofrecen las retenciones. */
  taxes?: ITax[];
}) {
  const isCreate = !client;
  const router = useRouter();
  const [tab, setTab] = useState("general");
  const methods = useZodForm(clientSchema, { defaultValues: toClientValues(client) });
  const showError = useActionError(methods.setError);
  const creditDays = useWatch({ control: methods.control, name: "creditDays" });

  // Vendedor: los activos, más el que ya tenía aunque se haya desactivado
  const userOptions = users.map((user) => ({ value: user.id, label: user.name, hint: user.email }));
  if (client?.salespersonId && !userOptions.some((option) => option.value === client.salespersonId)) {
    userOptions.push({ value: client.salespersonId, label: client.salespersonName ?? "Usuario desactivado", hint: "desactivado" });
  }

  const onSubmit = async (values: ClientSchemaType) => {
    const input = toClientInput(values);
    if (isCreate) delete input.active;
    // Cambio de días o límite de crédito: el motivo es obligatorio y queda en el historial
    if (client && (input.creditDays !== client.creditDays || (input.creditLimit ?? null) !== (client.creditLimit ?? null))) {
      const reason = await modalPrompt("Cambiaste los días o el límite de crédito. ¿Por qué?", {
        title: "Motivo del cambio de crédito",
        label: "Motivo",
        minLength: 3,
        maxLength: 500,
        confirmText: "Guardar",
      });
      if (reason === null) return false;
      input.creditChangeReason = reason.trim();
    }
    const res = await withLoading(client ? updateClient(client.id, input) : createClient(input), "Guardando cliente...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    const warnings = (res.dataExtra?.warnings as string[] | undefined) ?? [];
    if (warnings.length) await modalWarning(warnings.join("\n"), { title: isCreate ? "Cliente creado" : "Cliente actualizado" });
    else await modalSuccess(res.message);
    if (isCreate) {
      setTab("general");
      router.push(res.data?.id ? clientHref(res.data.id) : CLIENTS_PATH);
    } else router.refresh();
  };

  return (
    <FormLayout fullHeight methods={methods} onSubmit={onSubmit} readMode={!isCreate} canEdit={canEdit} resetAfterSave={isCreate} fieldAccess={fieldAccess}>
      <FormTabs tabs={TABS} value={tab} onChange={setTab} />

      <FormFields disabled={!canEdit}>
        {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
        <div className={tab === "general" ? "flex flex-col gap-4" : "hidden"}>
          <FormGroup md={2}>
            <FieldText<Values> name="name" label="Nombre *" maxLength={200} hint="Como lo conoces; la razón social va en Datos fiscales" />
            <FieldText<Values>
              name="code"
              label="Código"
              maxLength={20}
              placeholder={isCreate ? "Automático (CLI-00001)" : undefined}
              hint="Único en tu empresa"
            />
            <FieldText<Values> name="tradeName" label="Nombre comercial" maxLength={200} />
            <FieldMany2one<Values>
              name="activity"
              label="Actividad empresarial"
              options={toOptions(labels.activities)}
              allowCreate
              maxLength={120}
              placeholder="Buscar o crear, ej. Fabricación metálica"
            />
            <FieldText<Values> name="phone" label="Teléfono" maxLength={30} inputMode="tel" />
            <FieldText<Values> name="email" label="Correo" maxLength={160} inputMode="email" />
            <FieldTags<Values> name="tags" label="Etiquetas" options={labels.tags} />
            <ConditionalRender cond={!isCreate}>
              <FieldBoolean<Values> name="active" label="Cliente activo" variant="toggle" hint="Archivado: ya no se ofrece para vender" />
            </ConditionalRender>
          </FormGroup>
          <FieldsAddress<Values> name="address" description="Opcional. Si capturas algún dato, se piden los obligatorios." />
        </div>

        <div className={tab === "fiscal" ? "flex flex-col gap-6" : "hidden"}>
          <FieldsFiscal<Values>
            name="fiscal"
            description="Opcionales: se piden completos al facturar. Para venta al público en general se usa XAXX010101000."
          />
          <FormGroup
            title="Retenciones"
            description="Si el cliente te retiene impuestos (ej. ISR 1.25 % RESICO o IVA 2/3 por servicios): se agregan a los renglones nuevos de sus pedidos y salen en sus facturas."
          >
            <FieldMany2many<Values>
              name="withholdingTaxIds"
              label="Retenciones que hace el cliente"
              options={taxes.filter((tax) => tax.kind === "withholding" && (tax.active || client?.withholdingTaxIds.includes(tax.id))).map(taxOption)}
              emptyText="Sin retenciones"
            />
          </FormGroup>
          <FormGroup title="Correos adicionales o de facturación" description="A donde se mandan las facturas, además del correo del cliente.">
            <FieldOne2many<Values>
              name="billingEmails"
              addLabel="Agregar correo"
              emptyText="Sin correos adicionales."
              max={10}
              newRow={() => ({ email: "" })}
              columns={[
                {
                  key: "email",
                  label: "Correo",
                  render: (path) => (
                    <FieldText<Values> name={`${path}.email` as "billingEmails.0.email"} maxLength={160} inputMode="email" placeholder="facturas@cliente.com" />
                  ),
                },
              ]}
            />
          </FormGroup>
        </div>

        <div className={tab === "sales" ? "flex flex-col gap-4" : "hidden"}>
          <FormGroup md={2} title="Ventas">
            <FieldMany2one<Values>
              name="priceList"
              label="Lista de precios"
              options={toOptions(labels.priceLists)}
              allowClear
              placeholder="La primera de cada producto"
              hint="Los nombres de los precios de venta de los productos (ej. Mayoreo)"
            />
            <FieldMany2one<Values> name="salespersonId" label="Vendedor" options={userOptions} allowClear placeholder="Sin vendedor" />
            {shippingMethods.length > 0 && (
              <FieldMany2one<Values>
                name="shippingMethodId"
                label="Forma de envío preferida"
                options={shippingMethods
                  .filter((item) => item.active || item.id === client?.shippingMethodId)
                  .map((item) => ({ value: item.id, label: item.name, hint: item.active ? undefined : "archivada" }))}
                allowClear
                placeholder="La predeterminada de Ventas"
                hint="Se propone en sus pedidos de venta"
              />
            )}
          </FormGroup>
          <FormGroup
            md={2}
            title="Crédito"
            description="Con 0 días es de contado. Al vender, el crédito se bloquea si pasa el límite o tiene saldo vencido (un usuario con permiso lo autoriza)."
          >
            <FieldNumber<Values>
              name="creditDays"
              label="Días de crédito"
              widget="integer"
              // Con crédito se sugiere PPD; de contado, PUE
              onChange={(value, form) => {
                const method = form.getValues("paymentMethod");
                if ((value ?? 0) > 0 && !method) form.setValue("paymentMethod", "PPD", { shouldDirty: true });
                if (!value && method === "PPD") form.setValue("paymentMethod", "PUE", { shouldDirty: true });
              }}
            />
            <FieldNumber<Values>
              name="creditLimit"
              label="Límite de crédito"
              widget="monetary"
              disabled={!creditDays}
              hint={creditDays ? "Vacío = sin límite" : "Solo con días de crédito"}
            />
            <FieldWrapper name="creditStartDate" label="Inicio de crédito" hint="Lo pone el sistema al dar días de crédito; cambiar los días no lo mueve">
              <p className="input bg-base-200 w-full">
                {client?.creditStartDate ? formatDate(client.creditStartDate) : creditDays ? "Al guardar" : "Sin crédito"}
              </p>
            </FieldWrapper>
            <FieldNumber<Values> name="promissoryNote" label="Pagaré" widget="monetary" hint="Importe del pagaré firmado; vacío = sin pagaré" />
            <FieldMany2one<Values> name="paymentForm" label="Forma de pago" options={PAYMENT_FORMS} allowClear placeholder="Buscar forma de pago" />
            <FieldMany2one<Values> name="paymentMethod" label="Método de pago" options={PAYMENT_METHODS} allowClear placeholder="PUE o PPD" />
          </FormGroup>
          {/* Solo lectura: lo escribe el back con el motivo de cada cambio. Oculto por permiso llega vacío */}
          {client && fieldAccess?.creditHistory !== "hidden" && <CreditHistory history={client.creditHistory ?? []} />}
        </div>

        <div className={tab === "contacts" ? "" : "hidden"}>
          <FieldOne2many<Values>
            name="contacts"
            label="Contactos"
            hint="El principal es el que se propone en ventas y cobranza."
            addLabel="Agregar contacto"
            emptyText="Sin contactos."
            newRow={() => ({ id: "", name: "", position: "", phone: "", email: "", principal: false })}
            columns={[
              {
                key: "name",
                label: "Nombre *",
                className: "min-w-44",
                render: (path) => <FieldText<Values> name={`${path}.name` as "contacts.0.name"} maxLength={120} />,
              },
              {
                key: "position",
                label: "Puesto",
                className: "min-w-36",
                render: (path) => <FieldText<Values> name={`${path}.position` as "contacts.0.position"} maxLength={80} />,
              },
              {
                key: "phone",
                label: "Teléfono",
                className: "min-w-32",
                render: (path) => <FieldText<Values> name={`${path}.phone` as "contacts.0.phone"} maxLength={30} inputMode="tel" />,
              },
              {
                key: "email",
                label: "Correo",
                className: "min-w-44",
                render: (path) => <FieldText<Values> name={`${path}.email` as "contacts.0.email"} maxLength={160} inputMode="email" />,
              },
              {
                key: "principal",
                label: "Principal",
                className: "w-20",
                render: (path) => (
                  <FieldBoolean<Values>
                    name={`${path}.principal` as "contacts.0.principal"}
                    label=""
                    // Uno solo es el principal
                    onChange={(value, form) => {
                      if (!value) return;
                      const index = Number(path.split(".")[1]);
                      form.getValues("contacts").forEach((_contact, other) => {
                        if (other !== index) form.setValue(`contacts.${other}.principal`, false, { shouldDirty: true });
                      });
                    }}
                  />
                ),
              },
            ]}
          />
        </div>

        <div className={tab === "delivery" ? "" : "hidden"}>
          <FieldRecordList<Values>
            name="deliveryAddresses"
            label="Domicilios de entrega"
            hint="Además del domicilio principal. El de por defecto se propone al vender."
            itemLabel="Domicilio de entrega"
            addLabel="Agregar domicilio"
            emptyText="Sin domicilios de entrega."
            newRow={() => ({ id: "", alias: "", address: toAddressValues(null), receiver: "", phone: "", isDefault: false })}
            renderCard={(row) => (
              <>
                <p className="flex items-center gap-2 font-medium">
                  <MapPin className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{String(row.alias || "Sin alias")}</span>
                  {!!row.isDefault && <span className="badge badge-neutral badge-xs">Por defecto</span>}
                </p>
                <p className="text-base-content/70 mt-1">{formatAddress(row.address as IAddress) || "Sin domicilio"}</p>
                {(!!row.receiver || !!row.phone) && (
                  <p className="text-base-content/60 mt-1 text-xs">{[row.receiver, row.phone].filter(Boolean).join(" · ")}</p>
                )}
              </>
            )}
            renderForm={(path, index) => (
              <div className="flex flex-col gap-4">
                <FormGroup md={2}>
                  <FieldText<Values> name={`${path}.alias` as "deliveryAddresses.0.alias"} label="Alias *" maxLength={80} placeholder="Ej. Planta El Salto" />
                  <FieldBoolean<Values>
                    name={`${path}.isDefault` as "deliveryAddresses.0.isDefault"}
                    label="Por defecto"
                    variant="toggle"
                    onChange={(value, form) => {
                      if (!value) return;
                      form.getValues("deliveryAddresses").forEach((_row, other) => {
                        if (other !== index) form.setValue(`deliveryAddresses.${other}.isDefault`, false, { shouldDirty: true });
                      });
                    }}
                  />
                  <FieldText<Values> name={`${path}.receiver` as "deliveryAddresses.0.receiver"} label="Recibe" maxLength={120} />
                  <FieldText<Values> name={`${path}.phone` as "deliveryAddresses.0.phone"} label="Teléfono" maxLength={30} inputMode="tel" />
                </FormGroup>
                <FieldsAddress<Values> name={`${path}.address`} />
              </div>
            )}
          />
        </div>
      </FormFields>
    </FormLayout>
  );
}
