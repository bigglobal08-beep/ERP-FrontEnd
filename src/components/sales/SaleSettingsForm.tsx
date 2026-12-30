"use client";

import { useRouter } from "next/navigation";
import { z } from "zod";
import { updateSaleSettings } from "@/app/actions/sales-actions";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { SHIPPING_KIND_LABELS, type ISaleSettings, type ShippingKind } from "@/lib/sales/interface";

// Mismas reglas que el validador del back (saleSettingsSchema)
const schema = z
  .object({
    quotationValidityDays: z.number("Indica los días").int("Días enteros").min(1, "Mínimo 1").max(365, "Máximo 365"),
    allowSameChecker: z.boolean(),
    maxDiscount: z.number("Indica el porcentaje").min(0, "No puede ser negativo").max(100, "Máximo 100 %"),
    defaultPriceList: z.string().nullable(),
    requireClientPriceList: z.boolean(),
    servicesEnabled: z.boolean(),
    serviceInvoicing: z.enum(["on_confirm", "on_done"]),
    clientWithholdingsOn: z.enum(["services", "all"]),
    deliveryPhotoRequired: z.boolean(),
    deliverySignatureRequired: z.boolean(),
    notifyClientOnRoute: z.boolean(),
    shippingMethods: z
      .array(
        z.object({
          id: z.string(),
          name: z.string().trim().min(2, "Mínimo 2 caracteres").max(60, "Máximo 60 caracteres"),
          kind: z.enum(["counter", "pickup", "own_delivery", "carrier"]),
          active: z.boolean(),
          isDefault: z.boolean(),
        }),
      )
      .min(1, "Agrega al menos una forma de envío")
      .max(30),
    returnReasons: z
      .array(z.object({ id: z.string(), name: z.string().trim().min(3, "Mínimo 3 caracteres").max(80, "Máximo 80 caracteres"), active: z.boolean() }))
      .min(1, "Agrega al menos un motivo")
      .max(50),
  })
  .superRefine((values, ctx) => {
    if (values.shippingMethods.filter((item) => item.isDefault).length > 1) {
      ctx.addIssue({ code: "custom", path: ["shippingMethods"], message: "Solo una forma de envío puede ser la predeterminada" });
    }
    if (!values.returnReasons.some((item) => item.active)) ctx.addIssue({ code: "custom", path: ["returnReasons"], message: "Deja al menos un motivo activo" });
    if (!values.shippingMethods.some((item) => item.active)) ctx.addIssue({ code: "custom", path: ["shippingMethods"], message: "Deja al menos una activa" });
  });
type Values = z.input<typeof schema>;

const KIND_OPTIONS = (Object.keys(SHIPPING_KIND_LABELS) as ShippingKind[]).map((kind) => ({ value: kind, label: SHIPPING_KIND_LABELS[kind] }));

/** Configuración de Ventas. Abre en solo lectura; Editar habilita los campos. */
export default function SaleSettingsForm({
  settings,
  priceLists,
  canEdit,
  fieldAccess,
}: {
  settings: ISaleSettings;
  priceLists: string[];
  canEdit: boolean;
  fieldAccess?: FieldAccess;
}) {
  const router = useRouter();
  const methods = useZodForm(schema, {
    defaultValues: {
      quotationValidityDays: settings.quotationValidityDays,
      maxDiscount: settings.maxDiscount,
      allowSameChecker: settings.allowSameChecker,
      defaultPriceList: settings.defaultPriceList,
      requireClientPriceList: settings.requireClientPriceList ?? false,
      servicesEnabled: settings.servicesEnabled ?? false,
      serviceInvoicing: settings.serviceInvoicing ?? "on_done",
      clientWithholdingsOn: settings.clientWithholdingsOn ?? "services",
      deliveryPhotoRequired: settings.deliveryPhotoRequired ?? false,
      deliverySignatureRequired: settings.deliverySignatureRequired ?? false,
      notifyClientOnRoute: settings.notifyClientOnRoute ?? false,
      shippingMethods: settings.shippingMethods.map((item) => ({ ...item })),
      returnReasons: (settings.returnReasons ?? []).map((item) => ({ ...item })),
    },
  });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: z.output<typeof schema>) => {
    const res = await withLoading(
      updateSaleSettings({
        ...values,
        defaultPriceList: values.defaultPriceList || null,
        shippingMethods: values.shippingMethods.map(({ id, ...item }) => ({ ...item, ...(id && { id }) })),
        returnReasons: values.returnReasons.map(({ id, ...item }) => ({ ...item, ...(id && { id }) })),
      }),
      "Guardando configuración...",
    );
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormLayout methods={methods} onSubmit={onSubmit} readMode canEdit={canEdit} fieldAccess={fieldAccess} resetAfterSave={false}>
      <FormFields>
        <div className="flex flex-col gap-6">
          <FormGroup title="Cotizaciones y precios" description="Vigencia de las cotizaciones y qué requiere autorización." md={3}>
            <FieldNumber<Values>
              name="quotationValidityDays"
              label="Vigencia de la cotización (días)"
              decimals={0}
              hint="Una cotización vencida se confirma hasta actualizar precios"
            />
            <FieldNumber<Values>
              name="maxDiscount"
              label="Descuento máximo sin autorización (%)"
              decimals={2}
              hint="Arriba de esto pide la acción Autorizar descuento"
            />
            <FieldBoolean<Values>
              name="requireClientPriceList"
              label="Exigir lista de precios del cliente"
              variant="toggle"
              hint="No se cotiza a un cliente sin lista, ni un producto sin precio en esa lista (los servicios sí). Encendido, la lista por defecto no se usa"
            />
            <FieldMany2one<Values>
              name="defaultPriceList"
              label="Lista de precios por defecto"
              options={priceLists.map((name) => ({ value: name, label: name }))}
              allowClear
              placeholder="La primera de cada producto"
              hint="Para clientes sin lista de precios"
            />
          </FormGroup>
          <FormGroup title="Surtido" description="Control de la revisión de lo surtido.">
            <FieldBoolean<Values>
              name="allowSameChecker"
              label="Puede revisar quien surtió"
              variant="toggle"
              hint="Apagado: la revisión la hace otro usuario, no quien surtió (control cruzado). Enciéndelo en sucursales con un solo almacenista."
            />
          </FormGroup>
          <FormGroup title="Entregas" description="Lo que se le pide al chofer en Mis entregas y el aviso al cliente." md={3}>
            <FieldBoolean<Values> name="deliveryPhotoRequired" label="Exigir foto" variant="toggle" hint="El chofer no cierra su visita sin tomar una foto" />
            <FieldBoolean<Values> name="deliverySignatureRequired" label="Exigir firma" variant="toggle" hint="Firma en el celular quien recibe o entrega" />
            <FieldBoolean<Values>
              name="notifyClientOnRoute"
              label="Avisar al cliente que va en camino"
              variant="toggle"
              hint="Correo al contacto principal cuando su pedido con entrega propia sale a ruta. Plantilla «Pedido en camino»; necesita el correo (SMTP) configurado"
            />
          </FormGroup>
          <FormGroup title="Servicios" description="Instalación, mantenimiento, fletes, mano de obra: productos de tipo servicio." md={3}>
            <FieldBoolean<Values> name="servicesEnabled" label="Vender servicios" variant="toggle" hint="No apartan, no se surten ni se entregan por almacén" />
            <FieldSelect<Values>
              name="serviceInvoicing"
              label="Se facturan"
              options={[
                { value: "on_done", label: "Al marcarlos realizados" },
                { value: "on_confirm", label: "Al confirmar el pedido" },
              ]}
              hint="Realizado guarda fecha y quién; requiere la acción Marcar servicios realizados"
            />
            <FieldSelect<Values>
              name="clientWithholdingsOn"
              label="Retenciones del cliente en"
              options={[
                { value: "services", label: "Solo servicios" },
                { value: "all", label: "Todos los renglones" },
              ]}
              hint="Las del campo Retenciones de la ficha del cliente"
            />
          </FormGroup>
          <FieldOne2many<Values>
            name="shippingMethods"
            numbered={false}
            label="Formas de envío"
            hint="El tipo decide qué pide el pedido (la dirección en entrega propia y paquetería) y, después, las etapas del seguimiento. Una forma que ya se usó se archiva (Activa), no se borra."
            variant="grid"
            addLabel="Agregar forma de envío"
            emptyText="Sin formas de envío."
            max={30}
            newRow={() => ({ id: "", name: "", kind: "pickup" as const, active: true, isDefault: false })}
            columns={[
              {
                key: "name",
                label: "Nombre *",
                className: "min-w-48",
                render: (path) => <FieldText<Values> name={`${path}.name` as "shippingMethods.0.name"} maxLength={60} placeholder="Ej. Cliente recoge" />,
              },
              {
                key: "kind",
                label: "Tipo *",
                className: "min-w-64",
                render: (path) => <FieldSelect<Values> name={`${path}.kind` as "shippingMethods.0.kind"} options={KIND_OPTIONS} />,
              },
              {
                key: "active",
                label: "Activa",
                className: "w-24",
                render: (path) => <FieldBoolean<Values> name={`${path}.active` as "shippingMethods.0.active"} label="Sí" variant="toggle" />,
              },
              {
                key: "isDefault",
                label: "Predeterminada",
                className: "w-32",
                render: (path) => <FieldBoolean<Values> name={`${path}.isDefault` as "shippingMethods.0.isDefault"} label="Sí" variant="toggle" />,
              },
            ]}
          />
          <FieldOne2many<Values>
            name="returnReasons"
            numbered={false}
            label="Motivos de devolución"
            hint="Se eligen por partida al registrar una devolución del cliente. Uno que ya se usó se archiva (Activo), no se quita."
            variant="grid"
            addLabel="Agregar motivo"
            emptyText="Sin motivos."
            max={50}
            newRow={() => ({ id: "", name: "", active: true })}
            columns={[
              {
                key: "name",
                label: "Motivo *",
                className: "min-w-64",
                render: (path) => <FieldText<Values> name={`${path}.name` as "returnReasons.0.name"} maxLength={80} placeholder="Ej. Medida incorrecta" />,
              },
              {
                key: "active",
                label: "Activo",
                className: "w-24",
                render: (path) => <FieldBoolean<Values> name={`${path}.active` as "returnReasons.0.active"} label="Sí" variant="toggle" />,
              },
            ]}
          />
        </div>
      </FormFields>
    </FormLayout>
  );
}
