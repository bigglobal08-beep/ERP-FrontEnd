"use client";

import { BadgePercent, Landmark } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { createSupplier, updateSupplier } from "@/app/actions/suppliers-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldRecordList from "@/components/ui/form/FieldRecordList";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldsAddress from "@/components/ui/form/FieldsAddress";
import FieldsFiscal from "@/components/ui/form/FieldsFiscal";
import FieldTags from "@/components/ui/form/FieldTags";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs from "@/components/ui/form/FormTabs";
import CreditHistory from "@/components/ui/history/CreditHistory";
import { modalPrompt, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ITenantUserOption } from "@/lib/branches/interface";
import { PAYMENT_FORMS, PAYMENT_METHODS } from "@/lib/sat/catalogs";
import { bankAccountLabel, FOREIGN_RFC, SUPPLIER_CURRENCIES, SUPPLIER_ORIGINS, type ISupplier, type SupplierLabels } from "@/lib/suppliers/interface";
import { supplierHref, SUPPLIERS_PATH } from "@/lib/suppliers/routes";
import {
  bankAccountsChanged,
  supplierSchema,
  toSupplierInput,
  toSupplierValues,
  type SupplierSchemaInput,
  type SupplierSchemaType,
} from "@/schemas/supplier.schema";
import BankHistory from "./BankHistory";

type Values = SupplierSchemaInput;

const TABS = [
  { id: "general", label: "Información general" },
  { id: "fiscal", label: "Datos fiscales" },
  { id: "purchases", label: "Compras y crédito" },
  { id: "terms", label: "Condiciones de pago" },
  { id: "banks", label: "Cuentas bancarias" },
  { id: "contacts", label: "Contactos" },
];

const shortDate = (value: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));

/** "desde 1 dic 2026 hasta 31 dic 2026", "hasta 31 dic 2026" o "" (sin límite). */
function validityText(from: unknown, to: unknown): string {
  const parts = [from ? `desde ${shortDate(String(from))}` : "", to ? `hasta ${shortDate(String(to))}` : ""].filter(Boolean);
  return parts.length ? `Vigente ${parts.join(" ")}` : "";
}

const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

const askReason = (message: string, title: string) =>
  modalPrompt(message, { title, label: "Motivo", minLength: 3, maxLength: 500, confirmText: "Guardar" });

/**
 * Alta y ficha de un proveedor. Cambiar el crédito que nos da o las cuentas bancarias pide un motivo y queda en su
 * historial (las cuentas son lo que más se cuida contra fraude). Código vacío = el siguiente consecutivo (PRV-00001).
 */
export default function SupplierForm({
  supplier,
  labels,
  users,
  canEdit,
  fieldAccess,
}: {
  supplier?: ISupplier;
  labels: SupplierLabels;
  // Usuarios activos para elegir el comprador
  users: ITenantUserOption[];
  canEdit: boolean;
  fieldAccess?: FieldAccess;
}) {
  const isCreate = !supplier;
  const router = useRouter();
  const [tab, setTab] = useState("general");
  const methods = useZodForm(supplierSchema, { defaultValues: toSupplierValues(supplier) });
  const showError = useActionError(methods.setError);
  // Comprador: los activos, más el que ya tenía aunque se haya desactivado
  const buyerOptions = users.map((user) => ({ value: user.id, label: user.name, hint: user.email }));
  if (supplier?.buyerId && !buyerOptions.some((option) => option.value === supplier.buyerId)) {
    buyerOptions.push({ value: supplier.buyerId, label: supplier.buyerName ?? "Usuario desactivado", hint: "desactivado" });
  }
  const [creditDays, origin, currency] = useWatch({ control: methods.control, name: ["creditDays", "origin", "currency"] });

  const onSubmit = async (values: SupplierSchemaType) => {
    const input = toSupplierInput(values);
    if (isCreate) delete input.active;
    if (supplier) {
      if (input.creditDays !== supplier.creditDays || (input.creditLimit ?? null) !== (supplier.creditLimit ?? null)) {
        const reason = await askReason("Cambiaste los días o el límite de crédito. ¿Por qué?", "Motivo del cambio de crédito");
        if (reason === null) return false;
        input.creditChangeReason = reason.trim();
      }
      if (bankAccountsChanged(supplier.bankAccounts, input.bankAccounts)) {
        const reason = await askReason(
          "Cambiaste las cuentas bancarias. Confirma el cambio con el proveedor por un medio distinto al que te lo pidió. ¿Por qué se cambian?",
          "Motivo del cambio de cuentas",
        );
        if (reason === null) return false;
        input.bankChangeReason = reason.trim();
      }
    }
    const res = await withLoading(supplier ? updateSupplier(supplier.id, input) : createSupplier(input), "Guardando proveedor...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    const warnings = (res.dataExtra?.warnings as string[] | undefined) ?? [];
    if (warnings.length) await modalWarning(warnings.join("\n"), { title: isCreate ? "Proveedor creado" : "Proveedor actualizado" });
    else await modalSuccess(res.message);
    if (isCreate) {
      setTab("general");
      router.push(res.data?.id ? supplierHref(res.data.id) : SUPPLIERS_PATH);
    } else router.refresh();
  };

  return (
    <FormLayout
      fullHeight
      methods={methods}
      onSubmit={onSubmit}
      readMode={!isCreate}
      canEdit={canEdit}
      resetAfterSave={isCreate}
      fieldAccess={fieldAccess}
    >
      <FormTabs tabs={TABS} value={tab} onChange={setTab} />

      <FormFields disabled={!canEdit}>
        {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
        <div className={tab === "general" ? "flex flex-col gap-4" : "hidden"}>
          <FormGroup md={2}>
            <FieldText<Values> name="name" label="Nombre *" maxLength={200} hint="Como lo conoces; la razón social va en Datos fiscales" />
            <FieldText<Values> name="code" label="Código" maxLength={20} placeholder={isCreate ? "Automático (PRV-00001)" : undefined} hint="Único en tu empresa" />
            <FieldText<Values> name="tradeName" label="Nombre comercial" maxLength={200} />
            <FieldMany2one<Values>
              name="activity"
              label="Actividad empresarial"
              options={toOptions(labels.activities)}
              allowCreate
              maxLength={120}
              placeholder="Buscar o crear, ej. Distribuidor de aceros"
            />
            <FieldSelect<Values>
              name="origin"
              label="Origen *"
              options={SUPPLIER_ORIGINS}
              // Un extranjero sin RFC usa el genérico; en USD por lo común
              onChange={(value, form) => {
                if (value === "foreign" && !form.getValues("fiscal.rfc")) form.setValue("fiscal.rfc", FOREIGN_RFC, { shouldDirty: true });
                if (value === "national" && form.getValues("fiscal.rfc") === FOREIGN_RFC) form.setValue("fiscal.rfc", "", { shouldDirty: true });
              }}
            />
            <FieldSelect<Values> name="currency" label="Moneda *" options={SUPPLIER_CURRENCIES} hint="Moneda por defecto de sus compras y su pedido mínimo" />
            <FieldText<Values> name="phone" label="Teléfono" maxLength={30} inputMode="tel" />
            <FieldText<Values> name="email" label="Correo" maxLength={160} inputMode="email" />
            <FieldTags<Values> name="tags" label="Etiquetas" options={labels.tags} />
            <ConditionalRender cond={!isCreate}>
              <FieldBoolean<Values> name="active" label="Proveedor activo" variant="toggle" hint="Archivado: ya no se ofrece para comprar" />
            </ConditionalRender>
          </FormGroup>
          <FieldsAddress<Values> name="address" description="Opcional. Si capturas algún dato, se piden los obligatorios." />
        </div>

        <div className={tab === "fiscal" ? "flex flex-col gap-6" : "hidden"}>
          <FieldsFiscal<Values>
            name="fiscal"
            withCfdiUse={false}
            description={`Opcionales: se piden completos al registrar sus facturas. Un extranjero usa ${FOREIGN_RFC}.`}
          />
          <ConditionalRender cond={origin === "foreign"}>
            <FormGroup md={2} title="Proveedor extranjero">
              <FieldText<Values> name="foreignTaxId" label="ID fiscal extranjero" maxLength={40} hint="Tax ID / VAT / NIF de su país" />
            </FormGroup>
          </ConditionalRender>
          <FormGroup title="Correos adicionales o de facturación" description="A donde se le piden o de donde llegan sus facturas, además de su correo.">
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
                  render: (path) => <FieldText<Values> name={`${path}.email` as "billingEmails.0.email"} maxLength={160} inputMode="email" placeholder="facturas@proveedor.com" />,
                },
              ]}
            />
          </FormGroup>
        </div>

        <div className={tab === "purchases" ? "flex flex-col gap-4" : "hidden"}>
          <FormGroup md={2} title="Abastecimiento">
            <FieldMany2one<Values> name="buyerId" label="Comprador" options={buyerOptions} allowClear placeholder="Sin comprador" hint="Usuario de la empresa que le compra" />
            <div className="hidden md:block" />
            <FieldNumber<Values> name="leadTimeDays" label="Tiempo de entrega (días)" widget="integer" hint="Cuántos días tarda en entregar" />
            <FieldNumber<Values> name="minimumOrder" label="Pedido mínimo" widget="monetary" currency={currency ?? "MXN"} hint="En la moneda del proveedor" />
          </FormGroup>
          <FormGroup md={2} title="Crédito que nos da" description="Con 0 días es de contado. Cualquier cambio de días o límite pide un motivo y queda en el historial.">
            <FieldNumber<Values>
              name="creditDays"
              label="Días de crédito"
              widget="integer"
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
              currency={currency ?? "MXN"}
              disabled={!creditDays}
              hint={creditDays ? "Vacío = sin límite" : "Solo con días de crédito"}
            />
            <FieldMany2one<Values> name="paymentForm" label="Forma de pago" options={PAYMENT_FORMS} allowClear placeholder="Con qué le pagamos" />
            <FieldMany2one<Values> name="paymentMethod" label="Método de pago" options={PAYMENT_METHODS} allowClear placeholder="PUE o PPD" />
          </FormGroup>
          {/* Solo lectura: lo escribe el back con el motivo de cada cambio */}
          {supplier && fieldAccess?.creditHistory !== "hidden" && <CreditHistory history={supplier.creditHistory ?? []} />}
        </div>

        <div className={tab === "terms" ? "flex flex-col gap-4" : "hidden"}>
          <div role="note" className="alert alert-info alert-soft text-sm">
            <BadgePercent className="size-5" />
            <span>
              Descuentos por pronto pago que nos da el proveedor. Los días cuentan desde la fecha de su factura y el descuento va sobre el subtotal;
              los impuestos bajan en proporción. Ej.: $10,000 + IVA $1,600 = $11,600 con 2 % → pagas $11,368 (el proveedor emite la nota de crédito). Compras y
              Cuentas por pagar lo aplicarán.
            </span>
          </div>
          <FieldRecordList<Values>
            name="paymentTerms"
            label="Condiciones de pago"
            hint="Los días no pueden pasar los días de crédito que da el proveedor. Sin vigencia, aplica siempre."
            itemLabel="Condición de pago"
            addLabel="Agregar condición"
            emptyText="Sin condiciones de pago."
            max={20}
            newRow={() => ({ id: "", name: "", days: 0, discount: 0, minimumAmount: null, validFrom: null, validTo: null, paymentForm: null, notes: "" })}
            renderCard={(row) => {
              const min = row.minimumAmount as number | null;
              const details = [
                min ? `Desde ${new Intl.NumberFormat("es-MX", { style: "currency", currency: currency ?? "MXN" }).format(min)}` : "",
                validityText(row.validFrom, row.validTo),
                row.paymentForm ? `Solo ${PAYMENT_FORMS.find((form) => form.value === row.paymentForm)?.label ?? row.paymentForm}` : "",
              ].filter(Boolean);
              return (
                <>
                  <p className="flex items-center gap-2 font-medium">
                    <BadgePercent className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{String(row.name || "Sin nombre")}</span>
                    <span className="badge badge-neutral badge-sm">{Number(row.discount ?? 0)} %</span>
                  </p>
                  <p className="text-base-content/70 mt-1">{Number(row.days) ? `Hasta ${Number(row.days)} días de la fecha de factura` : "De contado (el mismo día)"}</p>
                  {!!details.length && <p className="text-base-content/60 mt-1 text-xs">{details.join(" · ")}</p>}
                  {!!row.notes && <p className="text-base-content/60 mt-1 text-xs italic">{String(row.notes)}</p>}
                </>
              );
            }}
            renderForm={(path) => (
              <FormGroup md={2}>
                <FieldText<Values> name={`${path}.name` as "paymentTerms.0.name"} label="Nombre *" maxLength={80} placeholder="Ej. Pago puntual" />
                <FieldNumber<Values> name={`${path}.days` as "paymentTerms.0.days"} label="Días de plazo *" widget="integer" hint="Desde la fecha de la factura; 0 = de contado" />
                <FieldNumber<Values> name={`${path}.discount` as "paymentTerms.0.discount"} label="Descuento % *" widget="float" decimals={2} hint="Sobre el subtotal" />
                <FieldNumber<Values>
                  name={`${path}.minimumAmount` as "paymentTerms.0.minimumAmount"}
                  label="Monto mínimo de factura"
                  widget="monetary"
                  currency={currency ?? "MXN"}
                  hint="Subtotal desde el que aplica; vacío = cualquiera"
                />
                <FieldDate<Values> name={`${path}.validFrom` as "paymentTerms.0.validFrom"} label="Vigente desde" />
                <FieldDate<Values> name={`${path}.validTo` as "paymentTerms.0.validTo"} label="Vigente hasta" />
                <FieldMany2one<Values>
                  name={`${path}.paymentForm` as "paymentTerms.0.paymentForm"}
                  label="Forma de pago requerida"
                  options={PAYMENT_FORMS}
                  allowClear
                  placeholder="Cualquiera"
                  hint="Ej. solo por transferencia"
                />
                <FieldTextarea<Values> name={`${path}.notes` as "paymentTerms.0.notes"} label="Notas" maxLength={300} rows={2} />
              </FormGroup>
            )}
          />
        </div>

        <div className={tab === "banks" ? "flex flex-col gap-6" : "hidden"}>
          <FieldRecordList<Values>
            name="bankAccounts"
            label="Cuentas bancarias"
            hint="La principal es a la que se le paga por defecto. Agregar, cambiar o quitar una cuenta pide un motivo y queda en el historial. No viajan en el Excel."
            itemLabel="Cuenta bancaria"
            addLabel="Agregar cuenta"
            emptyText="Sin cuentas bancarias."
            max={10}
            newRow={() => ({ id: "", bank: "", accountNumber: "", clabe: "", holder: methods.getValues("fiscal.businessName") || methods.getValues("name") || "", currency: currency ?? "MXN", swift: "", principal: false })}
            renderCard={(row) => (
              <>
                <p className="flex items-center gap-2 font-medium">
                  <Landmark className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{bankAccountLabel(row as { bank: string; clabe: string | null; accountNumber: string | null }) || "Sin banco"}</span>
                  {!!row.principal && <span className="badge badge-neutral badge-xs">Principal</span>}
                </p>
                <p className="text-base-content/70 mt-1">{[row.holder, row.currency].filter(Boolean).join(" · ")}</p>
              </>
            )}
            renderForm={(path, index) => (
              <FormGroup md={2}>
                <FieldText<Values> name={`${path}.bank` as "bankAccounts.0.bank"} label="Banco *" maxLength={80} placeholder="Ej. BBVA" />
                <FieldText<Values> name={`${path}.holder` as "bankAccounts.0.holder"} label="Titular *" maxLength={160} />
                <FieldText<Values> name={`${path}.clabe` as "bankAccounts.0.clabe"} label="CLABE" inputMode="numeric" maxLength={18} hint="18 dígitos (cuentas en México)" />
                <FieldText<Values> name={`${path}.accountNumber` as "bankAccounts.0.accountNumber"} label="Número de cuenta" maxLength={34} />
                <FieldSelect<Values> name={`${path}.currency` as "bankAccounts.0.currency"} label="Moneda *" options={SUPPLIER_CURRENCIES} />
                <FieldText<Values> name={`${path}.swift` as "bankAccounts.0.swift"} label="SWIFT / ABA" maxLength={20} hint="Cuentas en el extranjero" />
                <FieldBoolean<Values>
                  name={`${path}.principal` as "bankAccounts.0.principal"}
                  label="Cuenta principal"
                  variant="toggle"
                  onChange={(value, form) => {
                    if (!value) return;
                    form.getValues("bankAccounts").forEach((_account, other) => {
                      if (other !== index) form.setValue(`bankAccounts.${other}.principal`, false, { shouldDirty: true });
                    });
                  }}
                />
              </FormGroup>
            )}
          />
          {supplier && fieldAccess?.bankHistory !== "hidden" && <BankHistory history={supplier.bankHistory ?? []} />}
        </div>

        <div className={tab === "contacts" ? "" : "hidden"}>
          <FieldOne2many<Values>
            name="contacts"
            label="Contactos"
            hint="El principal es el que se propone en compras y pagos."
            addLabel="Agregar contacto"
            emptyText="Sin contactos."
            newRow={() => ({ id: "", name: "", position: "", phone: "", email: "", principal: false })}
            columns={[
              { key: "name", label: "Nombre *", className: "min-w-44", render: (path) => <FieldText<Values> name={`${path}.name` as "contacts.0.name"} maxLength={120} /> },
              { key: "position", label: "Puesto", className: "min-w-36", render: (path) => <FieldText<Values> name={`${path}.position` as "contacts.0.position"} maxLength={80} /> },
              { key: "phone", label: "Teléfono", className: "min-w-32", render: (path) => <FieldText<Values> name={`${path}.phone` as "contacts.0.phone"} maxLength={30} inputMode="tel" /> },
              { key: "email", label: "Correo", className: "min-w-44", render: (path) => <FieldText<Values> name={`${path}.email` as "contacts.0.email"} maxLength={160} inputMode="email" /> },
              {
                key: "principal",
                label: "Principal",
                className: "w-20",
                render: (path) => (
                  <FieldBoolean<Values>
                    name={`${path}.principal` as "contacts.0.principal"}
                    label=""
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
      </FormFields>
    </FormLayout>
  );
}
