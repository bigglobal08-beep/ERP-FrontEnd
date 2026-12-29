"use client";

import { Ban, CheckCircle2, FileText, FileUp, PackageCheck, PackageX, Send, Truck, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import {
  closePurchaseShortage,
  createPurchaseOrder,
  receivePurchase,
  setPurchasePickup,
  fetchPurchaseProductOptions,
  fetchPurchaseSupplierOptions,
  purchaseFlow,
  updatePurchaseOrder,
} from "@/app/actions/purchases-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import PdfButtons from "@/components/ui/documents/PdfButtons";
import OrderEmailButton from "@/components/ui/email/OrderEmailButton";
import CreateSupplierInvoiceButton from "@/components/payables/CreateSupplierInvoiceButton";
import { EmailLog } from "@/components/invoices/EmailDialog";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs from "@/components/ui/form/FormTabs";
import { PaymentPlanTable, PaymentTermsField } from "@/components/suppliers/PaymentTerms";
import { toPaymentTermRows } from "@/schemas/supplier.schema";
import StatusHistory from "@/components/ui/history/StatusHistory";
import { modalConfirm, modalError, modalPrompt, modalSuccess, modalWarning, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  isQuotation,
  lineAmounts,
  PURCHASE_STATUS_LABELS,
  purchaseMoney,
  type IPurchaseDocumentRef,
  type IPurchaseOrder,
  type IPurchaseProductOption,
  type IPurchaseSupplierOption,
  type IPurchaseTaxOption,
  type IPurchaseWarehouseOption,
  type PurchaseCurrency,
  type PurchaseOperations,
  type ReceiveInput,
} from "@/lib/purchases/interface";
import { SUPPLIER_INVOICES_PATH, uploadSupplierInvoiceHref } from "@/lib/payables/routes";
import { purchaseHref, RECEIPTS_PATH, RETURNS_PATH } from "@/lib/purchases/routes";
import PickupDialog from "./PickupDialog";
import ReceiveDialog from "./ReceiveDialog";
import {
  newPurchaseLine,
  purchaseOrderSchema,
  toPurchaseOrderInput,
  toPurchaseOrderValues,
  type PurchaseLineValues,
  type PurchaseOrderSchemaInput,
  type PurchaseOrderSchemaType,
} from "@/schemas/purchase-order.schema";

type Values = PurchaseOrderSchemaInput;

/** Importe de un renglón (se recalcula al escribir; el back guarda el definitivo). */
function LineAmount({ path, taxes }: { path: string; taxes: IPurchaseTaxOption[] }) {
  const { control } = useFormContext<Values>();
  const [line, currency] = useWatch({ control, name: [path as "lines.0", "currency"] }) as [PurchaseLineValues, PurchaseCurrency];
  const { subtotal } = lineAmounts(
    { quantity: line?.quantity ?? 0, unitPrice: line?.unitPrice ?? 0, discount: line?.discount ?? 0, taxIds: line?.taxIds ?? [] },
    taxes,
  );
  return <span className="cell-text text-right tabular-nums">{purchaseMoney(subtotal, currency)}</span>;
}

/** Producto del renglón por SKU: busca por SKU o nombre y al elegirlo muestra el SKU; propone sus impuestos de compra. */
function LineProduct({
  path,
  loadProducts,
  products,
}: {
  path: string;
  loadProducts: (search: string) => Promise<Many2oneOption[]>;
  products: Map<string, IPurchaseProductOption>;
}) {
  const { control } = useFormContext<Values>();
  const [productId, sku, label] = useWatch({
    control,
    name: [`${path}.productId` as "lines.0.productId", `${path}.productSku` as "lines.0.productSku", `${path}.productLabel` as "lines.0.productLabel"],
  });
  return (
    <FieldMany2one<Values>
      name={`${path}.productId` as "lines.0.productId"}
      options={productId ? [{ value: productId, label: sku || label || productId }] : []}
      loadOptions={loadProducts}
      placeholder="SKU"
      emptySearchText="Escribe SKU o nombre"
      onChange={(value, form) => {
        const product = value ? products.get(value) : undefined;
        form.setValue(`${path}.productSku` as "lines.0.productSku", product?.sku ?? "");
        form.setValue(`${path}.productLabel` as "lines.0.productLabel", product?.name ?? "");
        if (!product) return;
        form.setValue(`${path}.taxIds` as "lines.0.taxIds", product.purchaseTaxIds);
        // Como en Ventas: al elegir el producto se propone 1
        if (!form.getValues(`${path}.quantity` as "lines.0.quantity")) form.setValue(`${path}.quantity` as "lines.0.quantity", 1);
      }}
    />
  );
}

/** Descripción del renglón: el nombre del producto, sin editar. */
function LineDescription({ path }: { path: string }) {
  const { control } = useFormContext<Values>();
  const label = useWatch({ control, name: `${path}.productLabel` as "lines.0.productLabel" });
  return (
    <span className="cell-text" title={label}>
      {label || <span className="text-base-content/40">-</span>}
    </span>
  );
}

/** Totales al pie: subtotal, impuestos y total en la moneda de la orden. */
function Totals({ taxes }: { taxes: IPurchaseTaxOption[] }) {
  const { control } = useFormContext<Values>();
  const [lines, currency, exchangeRate] = useWatch({ control, name: ["lines", "currency", "exchangeRate"] });
  const sums = (lines ?? []).reduce(
    (acc, line) => {
      const amounts = lineAmounts(
        { quantity: line.quantity ?? 0, unitPrice: line.unitPrice ?? 0, discount: line.discount ?? 0, taxIds: line.taxIds ?? [] },
        taxes,
      );
      return { subtotal: acc.subtotal + amounts.subtotal, taxTotal: acc.taxTotal + amounts.taxTotal, total: acc.total + amounts.total };
    },
    { subtotal: 0, taxTotal: 0, total: 0 },
  );
  return (
    <dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-x-4 gap-y-1 text-sm">
      <dt className="text-base-content/70">Subtotal</dt>
      <dd className="text-right tabular-nums">{purchaseMoney(sums.subtotal, currency)}</dd>
      <dt className="text-base-content/70">Impuestos</dt>
      <dd className="text-right tabular-nums">{purchaseMoney(sums.taxTotal, currency)}</dd>
      <dt className="font-semibold">Total</dt>
      <dd className="text-right font-semibold tabular-nums">{purchaseMoney(sums.total, currency)}</dd>
      {currency === "USD" && !!exchangeRate && (
        <>
          <dt className="text-base-content/60 text-xs">En pesos (TC {exchangeRate})</dt>
          <dd className="text-base-content/60 text-right text-xs tabular-nums">{purchaseMoney(sums.total * exchangeRate, "MXN")}</dd>
        </>
      )}
    </dl>
  );
}

/**
 * Cotización y orden de compra (el mismo documento). Se edita mientras es cotización (borrador o enviada); desde que
 * se guarda tiene folio. Los botones de flujo salen según el estado y las acciones de Usuarios › Permisos.
 */
export default function PurchaseOrderForm({
  order,
  warehouses,
  taxes,
  buyers,
  canEdit,
  can,
  defaultWarehouseId,
  currentUserId,
  documents = [],
  allowCloseShortage = false,
  logistics = false,
}: {
  order?: IPurchaseOrder;
  warehouses: IPurchaseWarehouseOption[];
  taxes: IPurchaseTaxOption[];
  buyers: { id: string; name: string; email: string }[];
  // Permiso de editar (Usuarios › Permisos) o de crear en el alta
  canEdit: boolean;
  can: PurchaseOperations;
  // Alta: almacén propuesto (el primero de la sucursal actual) y comprador (el usuario de la sesión)
  defaultWarehouseId?: string;
  currentUserId?: string;
  // Recepciones y devoluciones de la orden
  documents?: IPurchaseDocumentRef[];
  // La configuración permite cerrar lo que el proveedor no entregó
  allowCloseShortage?: boolean;
  // La empresa tiene Logística: se puede pedir que la recojamos nosotros
  logistics?: boolean;
}) {
  const isCreate = !order;
  const router = useRouter();
  const methods = useZodForm(purchaseOrderSchema, { defaultValues: toPurchaseOrderValues(order, { warehouseId: defaultWarehouseId, buyerId: currentUserId }) });
  const showError = useActionError(methods.setError);
  const editable = isCreate || (canEdit && isQuotation(order.status));
  const [supplierId, supplierLabel, currency, pickup] = useWatch({ control: methods.control, name: ["supplierId", "supplierLabel", "currency", "pickup"] });
  const [tab, setTab] = useState("order");

  // Productos y proveedores de las búsquedas (para proponer nombre, impuestos, moneda y comprador al elegir)
  const products = useRef(new Map<string, IPurchaseProductOption>()).current;
  const suppliers = useRef(new Map<string, IPurchaseSupplierOption>()).current;
  const loadProducts = async (search: string) => {
    const res = await fetchPurchaseProductOptions(search);
    (res.data ?? []).forEach((product) => products.set(product.id, product));
    // En la lista: SKU con el nombre al lado; al elegirlo, la celda muestra solo el SKU
    return (res.data ?? []).map((product) => ({ value: product.id, label: product.sku || product.name, hint: product.sku ? product.name : undefined }));
  };
  const loadSuppliers = async (search: string) => {
    const res = await fetchPurchaseSupplierOptions(search);
    (res.data ?? []).forEach((supplier) => suppliers.set(supplier.id, supplier));
    return (res.data ?? []).map((supplier) => ({
      value: supplier.id,
      label: `${supplier.code} · ${supplier.name}`,
      hint: [supplier.rfc, supplier.currency].filter(Boolean).join(" · "),
    }));
  };

  const buyerOptions = buyers.map((user) => ({ value: user.id, label: user.name, hint: user.email }));
  if (order?.buyerId && !buyerOptions.some((option) => option.value === order.buyerId))
    buyerOptions.push({ value: order.buyerId, label: order.buyerName ?? "Usuario desactivado", hint: "desactivado" });
  const warehouseOptions = warehouses.map((item) => ({ value: item.id, label: `${item.code} · ${item.name}` }));
  if (order && !warehouseOptions.some((option) => option.value === order.warehouseId))
    warehouseOptions.push({ value: order.warehouseId, label: `${order.warehouseCode ?? ""} · ${order.warehouseName ?? ""}` });
  const taxOptions = taxes.map((tax) => ({ value: tax.id, label: tax.name }));

  const onSubmit = async (values: PurchaseOrderSchemaType) => {
    const input = toPurchaseOrderInput(values);
    const res = await withLoading(order ? updatePurchaseOrder(order.id, input) : createPurchaseOrder(input), "Guardando cotización...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    if (isCreate && res.data) router.push(purchaseHref(res.data.id, res.data.status));
    else router.refresh();
  };

  const flow = async (step: "send" | "confirm" | "draft" | "cancel") => {
    if (!order) return;
    if (methods.formState.isDirty) return modalError("Guarda los cambios antes de cambiar el estado.");
    let reason: string | undefined;
    if (step === "cancel") {
      const text = await modalPrompt(`Se cancela ${order.folio}; conserva su folio. ¿Por qué se cancela?`, {
        title: "Cancelar",
        label: "Motivo",
        minLength: 3,
        maxLength: 300,
        confirmText: "Cancelar",
      });
      if (text === null) return;
      reason = text.trim();
    } else if (step === "confirm") {
      const withoutPrice = (order.lines ?? []).filter((line) => !line.unitPrice).map((line) => line.description);
      const ok = await modalConfirm(
        `${order.folio} pasa a orden de compra en firme por ${purchaseMoney(order.total, order.currency)}. Ya no se editan cantidades ni precios.${withoutPrice.length ? ` Ojo: ${withoutPrice.join(", ")} va sin precio ($0.00) y así entrará su costo al inventario.` : ""}`,
        {
          title: "¿Confirmar la orden de compra?",
          confirmText: "Confirmar",
        },
      );
      if (!ok) return;
    }
    const res = await withLoading(purchaseFlow(order.id, step, reason), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    // Confirmada pasa a la vista de Órdenes; regresar a borrador o cancelar se queda en Cotizaciones
    if (res.data && res.data.status !== order.status) router.push(purchaseHref(res.data.id, res.data.status));
    else router.refresh();
  };

  const [receiving, setReceiving] = useState(false);
  const [changingPickup, setChangingPickup] = useState(false);
  const changePickup = async (body: { pickup: boolean; pickupPlace: string | null }) => {
    if (!order) return;
    setChangingPickup(false);
    const res = await withLoading(setPurchasePickup(order.id, body), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };
  const canClose = allowCloseShortage && can.closeShortage;

  const receive = async (input: ReceiveInput) => {
    if (!order) return;
    setReceiving(false);
    const res = await withLoading(receivePurchase(order.id, input), "Recibiendo...");
    if (!res.success) return modalError(res.message);
    // Lotes caducados o por caducar: se avisa, no detiene la recepción
    const warnings = (res.dataExtra?.warnings as string[] | undefined) ?? [];
    if (warnings.length) await modalWarning(`${res.message}\n\n${warnings.join("\n")}`, { title: "Recepción aplicada con avisos" });
    else await modalSuccess(res.message);
    router.refresh();
  };

  const closeShortage = async () => {
    if (!order) return;
    const text = await modalPrompt(`Lo que falta de ${order.folio} ya no se espera y la orden queda recibida. ¿Por qué se cierra?`, {
      title: "Cerrar lo que falta",
      label: "Motivo",
      minLength: 3,
      maxLength: 300,
      confirmText: "Cerrar",
    });
    if (text === null) return;
    const res = await withLoading(closePurchaseShortage(order.id, text.trim()), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const status = order?.status;
  const received = !!order?.lines?.some((line) => line.receivedQuantity > 0);
  // Facturable: confirmada, con algo recibido y sin facturar todo
  const billable = !!order && ["confirmed", "partial", "done"].includes(order.status) && received && order.billingStatus !== "full";

  return (
    <>
      {order && (
        <div className="mb-3 flex flex-wrap justify-end gap-2">
          <PdfButtons kind="purchase" id={order.id} isDirty={() => methods.formState.isDirty} />
          <ConditionalRender cond={can.email && status !== "cancelled"}>
            <OrderEmailButton kind="purchase" id={order.id} folio={order.folio} isDirty={() => methods.formState.isDirty} />
          </ConditionalRender>
          <ConditionalRender cond={!!can.invoice && billable}>
            <CreateSupplierInvoiceButton orderIds={[order.id]} folios={[order.folio]} />
            <Link href={uploadSupplierInvoiceHref("invoice", [order.id])} className="btn btn-outline btn-sm">
              <FileUp className="size-4" />
              Subir XML del proveedor
            </Link>
          </ConditionalRender>
          <ConditionalRender cond={!!can.invoice && order.billingStatus !== "none"}>
            <Link href={`${SUPPLIER_INVOICES_PATH}?purchaseOrderId=${order.id}`} className="btn btn-ghost btn-sm">
              <FileText className="size-4" />
              Facturas del proveedor
            </Link>
          </ConditionalRender>
          {status === "draft" && can.send && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => flow("send")}>
              <Send className="size-4" />
              Marcar como enviada
            </button>
          )}
          {status === "sent" && can.revert && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => flow("draft")}>
              <Undo2 className="size-4" />
              Regresar a borrador
            </button>
          )}
          {(status === "draft" || status === "sent") && can.confirm && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => flow("confirm")}>
              <CheckCircle2 className="size-4" />
              Confirmar orden
            </button>
          )}
          {(status === "confirmed" || status === "partial") && logistics && can.pickup && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChangingPickup(true)}>
              <Truck className="size-4" />
              {order.pickup ? "La recogemos nosotros" : "La entrega el proveedor"}
            </button>
          )}
          {(status === "confirmed" || status === "partial") && can.receive && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setReceiving(true)}>
              <PackageCheck className="size-4" />
              Recibir
            </button>
          )}
          {status === "partial" && canClose && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={closeShortage}>
              <PackageX className="size-4" />
              Cerrar lo que falta
            </button>
          )}
          {(status === "draft" || status === "sent" || status === "confirmed") && !received && can.cancel && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => flow("cancel")}>
              <Ban className="size-4" />
              Cancelar
            </button>
          )}
        </div>
      )}
      {order && changingPickup && <PickupDialog order={order} onSubmit={changePickup} onClose={() => setChangingPickup(false)} />}
      {order && receiving && <ReceiveDialog order={order} canClose={canClose} onSubmit={receive} onClose={() => setReceiving(false)} />}
      {!!documents.length && (
        <div role="note" className="alert alert-soft mb-3 flex-wrap text-sm">
          <span className="font-medium">Recepciones y devoluciones:</span>
          {documents.map((doc) => (
            <Link
              key={doc.id}
              href={`${doc.type === "purchase_receipt" ? RECEIPTS_PATH : RETURNS_PATH}?id=${encodeURIComponent(doc.id)}`}
              className="link font-mono"
            >
              {doc.folio}
            </Link>
          ))}
        </div>
      )}
      {order?.closeReason && (
        <div role="note" className="alert alert-soft mb-3 text-sm">
          {order.status === "cancelled" ? "Cancelada" : "Faltante cerrado"}: {(order.closeReason ?? "").replace(/^Faltante cerrado \((.*)\)$/, "$1")}
        </div>
      )}
      <FormLayout
        lockBranch
        fullHeight
        methods={methods}
        onSubmit={onSubmit}
        readMode={!isCreate}
        canEdit={editable}
        resetAfterSave={false}
        submitLabel="Guardar cotización"
      >
        <FormTabs
          tabs={[
            { id: "order", label: "Orden" },
            { id: "terms", label: "Condiciones de pago" },
          ]}
          value={tab}
          onChange={setTab}
        />
        <FormFields disabled={!editable}>
          {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
          <div className={tab === "terms" ? "flex flex-col gap-6" : "hidden"}>
            <div role="note" className="alert alert-info alert-soft text-sm">
              <span>
                Descuentos por pronto pago de esta orden: se copian del proveedor al elegirlo y se ajustan mientras es cotización. Al confirmar la orden quedan
                fijos, se calcula el presupuesto desde la fecha de confirmación y pasan a la factura del proveedor, donde se calculan con la fecha de su
                factura.
              </span>
            </div>
            <PaymentTermsField<Values>
              name="paymentTerms"
              currency={currency ?? "MXN"}
              hint="Solo para esta orden; el tabulador del proveedor no cambia. Los días no pasan los días de crédito del proveedor."
            />
            <section>
              <h3 className="mb-2 text-sm font-semibold">{order?.paymentPlanSaved ? "Presupuesto de pronto pago" : "Proyección de pronto pago"}</h3>
              {order?.paymentPlan ? (
                <>
                  <PaymentPlanTable
                    plan={order.paymentPlan}
                    currency={order.currency}
                    baseLabel={order.paymentPlanSaved ? "Fecha de confirmación" : isQuotation(order.status) ? "Si se confirmara hoy" : "Desde su confirmación"}
                  />
                  {isQuotation(order.status) && (
                    <p className="text-base-content/60 mt-2 text-xs">Se actualiza al guardar la cotización y queda fijo al confirmar la orden.</p>
                  )}
                </>
              ) : (
                <p className="text-base-content/60 text-sm">Guarda la cotización para ver cuánto se ahorraría con cada condición.</p>
              )}
            </section>
          </div>
          <div className={tab === "order" ? "flex flex-col gap-6" : "hidden"}>
            <FormGroup md={2} lg={3}>
              <FieldMany2one<Values>
                name="supplierId"
                label="Proveedor *"
                options={supplierId ? [{ value: supplierId, label: supplierLabel || supplierId }] : []}
                loadOptions={loadSuppliers}
                placeholder="Buscar proveedor"
                emptySearchText="Escribe código, nombre o RFC"
                onChange={(value, form) => {
                  const supplier = value ? suppliers.get(value) : undefined;
                  form.setValue("supplierLabel", supplier ? `${supplier.code} · ${supplier.name}` : "");
                  // Propone la moneda y las condiciones de pago del proveedor (el comprador es el usuario de la sesión)
                  if (supplier) {
                    form.setValue("currency", supplier.currency);
                    form.setValue("paymentTerms", toPaymentTermRows(supplier.paymentTerms), { shouldDirty: true });
                  }
                }}
              />
              <FieldText<Values> name="supplierReference" label="Referencia del proveedor" maxLength={80} hint="Folio de su cotización" />
              <FieldMany2one<Values> name="warehouseId" label="Entregar en *" options={warehouseOptions} placeholder="Elige el almacén" />
              <FieldDate<Values> name="date" label="Fecha *" />
              <FieldDate<Values> name="expectedDate" label="Fecha de entrega esperada" />
              <FieldMany2one<Values> name="buyerId" label="Comprador" options={buyerOptions} allowClear placeholder="Elige el comprador" />
              <FieldSelect<Values>
                name="currency"
                label="Moneda"
                options={[
                  { value: "MXN", label: "Pesos (MXN)" },
                  { value: "USD", label: "Dólares (USD)" },
                ]}
              />
              {currency === "USD" && (
                <FieldNumber<Values> name="exchangeRate" label="Tipo de cambio *" decimals={4} hint="De referencia; al recibir se usa el del día" />
              )}
              {logistics && (
                <FieldBoolean<Values> name="pickup" label="La recogemos nosotros" hint="Al confirmar la orden aparece en Logística › Recolecciones" />
              )}
              {logistics && pickup && (
                <FieldText<Values> name="pickupPlace" label="¿Dónde se recoge?" maxLength={300} hint="Vacío: en el domicilio del proveedor" />
              )}
            </FormGroup>

            <FieldOne2many<Values>
              name="lines"
              label="Renglones"
              variant="grid"
              columnsKey="purchase-lines"
              max={500}
              addLabel="Agregar producto"
              emptyText="Agrega los productos que se compran."
              newRow={() => ({ ...newPurchaseLine() })}
              columns={[
                {
                  key: "product",
                  label: "SKU *",
                  className: "min-w-44",
                  render: (path) => <LineProduct path={path} loadProducts={loadProducts} products={products} />,
                },
                { key: "description", label: "Descripción", className: "min-w-56", optional: true, render: (path) => <LineDescription path={path} /> },
                {
                  key: "quantity",
                  label: "Cantidad *",
                  className: "w-28",
                  render: (path) => <FieldNumber<Values> name={`${path}.quantity` as "lines.0.quantity"} decimals={4} />,
                },
                {
                  key: "unitPrice",
                  label: "Precio *",
                  className: "w-32",
                  render: (path) => <FieldNumber<Values> name={`${path}.unitPrice` as "lines.0.unitPrice"} widget="monetary" currency={currency} />,
                },
                {
                  key: "discount",
                  label: "Desc. %",
                  className: "w-24",
                  optional: true,
                  render: (path) => <FieldNumber<Values> name={`${path}.discount` as "lines.0.discount"} decimals={2} />,
                },
                {
                  key: "taxes",
                  label: "Impuestos",
                  className: "min-w-40",
                  optional: true,
                  render: (path) => (
                    <FieldMany2many<Values>
                      name={`${path}.taxIds` as "lines.0.taxIds"}
                      options={taxOptions}
                      max={10}
                      placeholder="Agregar"
                      emptyText="Sin impuestos"
                    />
                  ),
                },
                { key: "amount", label: "Importe", className: "w-32 text-right", optional: true, render: (path) => <LineAmount path={path} taxes={taxes} /> },
              ]}
            />

            <Totals taxes={taxes} />

            {/* Orden confirmada: avance de la recepción por renglón */}
            {order && !isQuotation(order.status) && !!order.lines?.length && (
              <div className="overflow-x-auto">
                <h3 className="mb-2 text-sm font-semibold">Recepción</h3>
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th className="w-10 text-right">#</th>
                      <th>Producto</th>
                      <th className="text-right">Pedido</th>
                      <th className="text-right">Recibido</th>
                      <th className="text-right">Devuelto</th>
                      <th className="text-right">Pendiente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((line) => {
                      // Cerrado el faltante, ya no se espera nada
                      const pending = order.status === "done" ? 0 : Math.max(line.quantity - line.receivedQuantity, 0);
                      return (
                        <tr key={line.id}>
                          <td className="text-base-content/60 text-right tabular-nums">{line.number}</td>
                          <td>{line.description}</td>
                          <td className="text-right tabular-nums">{line.quantity}</td>
                          <td className="text-right tabular-nums">{line.receivedQuantity}</td>
                          <td className="text-right tabular-nums">{line.returnedQuantity || "-"}</td>
                          <td className={`text-right tabular-nums ${pending > 0 ? "text-warning font-semibold" : ""}`}>{pending || "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <FormGroup>
              <FieldTextarea<Values> name="notes" label="Notas" maxLength={2000} rows={3} />
            </FormGroup>

            {order && <StatusHistory items={order.statusHistory ?? []} labels={PURCHASE_STATUS_LABELS} />}
          </div>
        </FormFields>
      </FormLayout>
      {order && <EmailLog emails={order.emails ?? []} />}
    </>
  );
}
