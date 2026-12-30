"use client";

import { Ban, CheckCircle2, PackageSearch, RefreshCw, Send, Undo2, Wrench } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import {
  completeSaleServices,
  confirmSaleOrder,
  createSaleOrder,
  fetchSaleClientOptions,
  fetchSaleProductOptions,
  saleFlow,
  updateSaleOrder,
} from "@/app/actions/sales-actions";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import ConditionalRender from "@/components/ui/ConditionalRender";
import PdfButtons from "@/components/ui/documents/PdfButtons";
import OrderEmailButton from "@/components/ui/email/OrderEmailButton";
import { EmailLog } from "@/components/invoices/EmailDialog";
import DocumentWhatsappButton from "@/components/whatsapp/DocumentWhatsappDialog";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import StatusHistory from "@/components/ui/history/StatusHistory";
import { modalConfirm, modalError, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  applicablePrices,
  DEFAULT_CFDI_USE,
  isSaleQuotation,
  needsAddress,
  priceFor,
  SALE_STATUS_LABELS,
  saleLineAmounts,
  saleMoney,
  type IProductPriceOption,
  type ISaleClientOption,
  type ISaleDeliveryAddress,
  type ISaleOrder,
  type ISaleProductOption,
  type ISaleTaxOption,
  type ISaleWarehouseOption,
  type IShippingMethod,
  type IShipment,
  SHIPMENT_STATUS_BADGE,
  SHIPMENT_STATUS_LABELS,
  type SaleOperations,
} from "@/lib/sales/interface";
import { CFDI_USES, PAYMENT_FORMS, PAYMENT_METHODS } from "@/lib/sat/catalogs";
import { fetchExchangeRate } from "@/app/actions/currency-actions";
import FieldSelect from "@/components/ui/form/FieldSelect";
import { SALE_SHIPMENTS_PATH, saleHref, shipmentHref } from "@/lib/sales/routes";
import {
  newSaleLine,
  priceInCurrency,
  saleOrderSchema,
  toSaleOrderInput,
  toSaleOrderValues,
  type SaleLineValues,
  type SaleOrderSchemaInput,
  type SaleOrderSchemaType,
} from "@/schemas/sale-order.schema";
import SaleAuditButton from "./SaleAuditButton";

type Values = SaleOrderSchemaInput;
type LinePath = "lines.0";

const addressText = (item: ISaleDeliveryAddress) =>
  [item.address.street, item.address.exteriorNumber, item.address.neighborhood, item.address.city].filter(Boolean).join(", ");

/** Valor de solo lectura del formulario (ej. el vendedor asignado al cliente). */
function ReadOnlyValue({ name, label, hint, empty }: { name: "salespersonName"; label: string; hint?: string; empty: string }) {
  const { control } = useFormContext<Values>();
  const value = useWatch({ control, name });
  return (
    <FieldWrapper label={label} hint={hint}>
      <div className={`input bg-base-200 w-full ${value ? "" : "text-base-content/50"}`}>{value || empty}</div>
    </FieldWrapper>
  );
}

/** Lista de precios del cliente (solo lectura): la referencia de los renglones; se cambia en el catálogo de Clientes. */
function PriceListDisplay({ defaultPriceList, required }: { defaultPriceList: string | null; required: boolean }) {
  const { control } = useFormContext<Values>();
  const [priceList, clientId] = useWatch({ control, name: ["priceList", "clientId"] });
  const text = !clientId ? "Se toma del cliente" : priceList || (required ? "Sin lista asignada" : `${defaultPriceList ?? "La primera de cada producto"} (por defecto)`);
  return (
    <FieldWrapper label="Lista de precios" hint="La del cliente; se cambia en su ficha">
      <div className={`input bg-base-200 w-full ${clientId ? "" : "text-base-content/50"}`}>{text}</div>
    </FieldWrapper>
  );
}

/** Importe de un renglón (se recalcula al escribir; el back guarda el definitivo). */
function LineAmount({ path, taxes, show }: { path: string; taxes: ISaleTaxOption[]; show: "subtotal" | "total" }) {
  const { control } = useFormContext<Values>();
  const line = useWatch({ control, name: path as LinePath }) as SaleLineValues;
  const amounts = saleLineAmounts(
    { quantity: line?.quantity ?? 0, unitPrice: line?.unitPrice ?? 0, discount: line?.discount ?? 0, taxIds: line?.taxIds ?? [] },
    taxes,
  );
  return <span className="cell-text text-right tabular-nums">{saleMoney(amounts[show])}</span>;
}

/** Producto por SKU: al elegirlo propone sus impuestos de venta y el precio de la lista del cliente. */
/** Bien sin precio en la lista del cliente para esa cantidad (misma regla que el back): por qué no se puede vender. */
function missingListPrice(line: Pick<SaleLineValues, "pricelist" | "quantity">, list: string | null): string | null {
  const quantity = line.quantity ?? 0;
  if ((priceFor(line.pricelist, list, quantity)?.fixedPrice ?? 0) > 0) return null;
  const key = (list ?? "").trim().toLowerCase();
  const from = line.pricelist.filter((price) => price.name.trim().toLowerCase() === key && price.fixedPrice > 0).sort((a, b) => a.minQty - b.minQty)[0];
  return from && from.minQty > quantity ? `Precio en ${list} desde ${from.minQty}` : `Sin precio en ${list}`;
}

/** Renglones que detienen la cotización: productos sin precio en la lista del cliente. */
function MissingPricesAlert({ isService }: { isService: (productId: string) => boolean }) {
  const { control } = useFormContext<Values>();
  const [lines, list] = useWatch({ control, name: ["lines", "priceList"] });
  const missing = (lines ?? []).filter((line) => line.productId && !isService(line.productId) && missingListPrice(line, list));
  if (!list || !missing.length) return null;
  return (
    <div role="alert" className="alert alert-error alert-soft text-sm">
      No se puede continuar: {missing.map((line) => line.productSku || line.productLabel).join(", ")} no {missing.length === 1 ? "tiene" : "tienen"} precio en la lista {list} para esa cantidad.
      Captúralo en el producto o quita el renglón.
    </div>
  );
}

function LineProduct({
  path,
  loadProducts,
  products,
  withholdingsFor,
  requirePriceList,
}: {
  path: string;
  // Solo se propone el precio de la lista del cliente, no el de otra
  requirePriceList: boolean;
  loadProducts: (search: string) => Promise<Many2oneOption[]>;
  products: Map<string, ISaleProductOption>;
  // Retenciones del cliente que lleva este producto (las mismas que agrega el back al guardar)
  withholdingsFor: (product: ISaleProductOption) => string[];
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
        const set = (field: string, next: unknown) => form.setValue(`${path}.${field}` as "lines.0.productSku", next as string, { shouldDirty: true });
        set("productSku", product?.sku ?? "");
        set("productLabel", product?.name ?? "");
        // Precios de lista en la moneda del pedido
        const currency = (form.getValues("currency") as "MXN" | "USD") ?? "MXN";
        const rate = (form.getValues("exchangeRate") as number | null) ?? 1;
        const pricelist = (product?.pricelist ?? []).map((price) => ({ ...price, fixedPrice: priceInCurrency(price, currency, rate), currency }));
        set("pricelist", pricelist);
        if (!product) return;
        set("taxIds", [...new Set([...product.saleTaxIds, ...withholdingsFor(product)])]);
        // Sin cantidad: 1 (así ya aplican los precios desde la primera pieza)
        let quantity = (form.getValues(`${path}.quantity` as "lines.0.quantity") as number | null) ?? 0;
        if (quantity <= 0) {
          quantity = 1;
          set("quantity", 1);
        }
        // Precio propuesto: la lista del cliente (o la primera del producto) para la cantidad capturada
        const listName = (form.getValues("priceList") as string | null) ?? product.pricelist[0]?.name ?? null;
        const strict = requirePriceList && product.type !== "service";
        const price = priceFor(pricelist, listName, quantity) ?? (strict ? null : applicablePrices(pricelist, quantity)[0]) ?? null;
        set("priceListName", price?.name ?? null);
        set("unitPrice", price?.fixedPrice ?? null);
      }}
    />
  );
}

/** Descripción: el nombre del producto, sin editar. */
function LineDescription({ path }: { path: string }) {
  const { control } = useFormContext<Values>();
  const label = useWatch({ control, name: `${path}.productLabel` as "lines.0.productLabel" });
  return (
    <span className="cell-text" title={label}>
      {label || <span className="text-base-content/40">-</span>}
    </span>
  );
}

/** Disponible en el almacén del pedido (de la búsqueda; los renglones guardados no lo traen). */
function LineAvailable({ path, products, services }: { path: string; products: Map<string, ISaleProductOption>; services: Map<string, string | null> }) {
  const { control } = useFormContext<Values>();
  const [productId, quantity, lineId] = useWatch({
    control,
    name: [`${path}.productId` as "lines.0.productId", `${path}.quantity` as "lines.0.quantity", `${path}.id` as "lines.0.id"],
  });
  // Servicio: no tiene existencias; en un pedido muestra si ya se realizó
  if (productId && (products.get(productId)?.type === "service" || services.has(productId))) {
    const doneAt = lineId ? services.get(`line:${lineId}`) : null;
    return (
      <span className="cell-text">
        <span className={`badge badge-soft badge-xs ${doneAt ? "badge-success" : "badge-info"}`} title={doneAt ? `Realizado ${doneAt}` : undefined}>
          {doneAt ? "Servicio realizado" : "Servicio"}
        </span>
      </span>
    );
  }
  const available = productId ? products.get(productId)?.available : null;
  if (available === null || available === undefined) return <span className="cell-text text-base-content/40 text-right">-</span>;
  const short = quantity !== null && quantity !== undefined && quantity > available;
  return (
    <span
      className={`cell-text text-right tabular-nums ${short ? "text-warning font-semibold" : ""}`}
      title={short ? "Lo que falte queda en backorder" : undefined}
    >
      {available}
    </span>
  );
}

/** Cantidad: al cambiarla, el precio de lista se ajusta a la cantidad mínima (Mayoreo desde 50, por ejemplo). */
function LineQuantity({ path }: { path: string }) {
  return (
    <FieldNumber<Values>
      name={`${path}.quantity` as "lines.0.quantity"}
      decimals={4}
      onChange={(value, form) => {
        const listName = form.getValues(`${path}.priceListName` as "lines.0.priceListName") as string | null;
        if (value === null) return;
        const pricelist = form.getValues(`${path}.pricelist` as "lines.0.pricelist") as IProductPriceOption[];
        if (!listName) {
          // Sin precio todavía (la lista del cliente pide más cantidad): al alcanzarla se propone
          const reached = priceFor(pricelist, form.getValues("priceList") as string | null, value);
          if (reached && form.getValues(`${path}.unitPrice` as "lines.0.unitPrice") === null) {
            form.setValue(`${path}.priceListName` as "lines.0.priceListName", reached.name, { shouldDirty: true });
            form.setValue(`${path}.unitPrice` as "lines.0.unitPrice", reached.fixedPrice, { shouldDirty: true });
          }
          return;
        }
        const price = priceFor(pricelist, listName, value);
        // Si esa lista no aplica para la cantidad, queda como precio libre con el mismo importe
        if (price) form.setValue(`${path}.unitPrice` as "lines.0.unitPrice", price.fixedPrice, { shouldDirty: true });
        else form.setValue(`${path}.priceListName` as "lines.0.priceListName", null, { shouldDirty: true });
      }}
    />
  );
}

/**
 * Lista de precios del renglón: todos los precios del producto. Por nombre, el que aplica a la cantidad; si
 * ninguno aplica, el de menor cantidad mínima ("desde N"): al elegirlo sube la cantidad a ese mínimo. Vacío = libre.
 */
function LinePriceList({ path }: { path: string }) {
  const { control } = useFormContext<Values>();
  const [pricelist, quantity, current] = useWatch({
    control,
    name: [`${path}.pricelist` as "lines.0.pricelist", `${path}.quantity` as "lines.0.quantity", `${path}.priceListName` as "lines.0.priceListName"],
  }) as [IProductPriceOption[], number | null, string | null];
  const qty = Math.max(quantity ?? 0, 1);
  const names = [...new Set((pricelist ?? []).map((price) => price.name.trim()))];
  const tierOf = (name: string) =>
    priceFor(pricelist ?? [], name, qty) ?? (pricelist ?? []).filter((price) => price.name.trim() === name).sort((a, b) => a.minQty - b.minQty)[0];
  const options = names.map((name) => {
    const price = tierOf(name);
    const reaches = price.minQty <= qty;
    return {
      value: name,
      label: name,
      hint: `${saleMoney(price.fixedPrice)}${price.minQty > 0 ? ` · desde ${price.minQty}` : ""}${reaches ? "" : " (sube la cantidad)"}`,
    };
  });
  if (current && !options.some((option) => option.value === current)) options.push({ value: current, label: current, hint: "ya no está en el producto" });
  return (
    <FieldMany2one<Values>
      name={`${path}.priceListName` as "lines.0.priceListName"}
      options={options}
      // El precio ya está en su columna: en el renglón solo el nombre de la lista
      hintInListOnly
      allowClear
      placeholder="Libre"
      emptySearchText="El producto no tiene precios de lista: escribe el precio"
      onChange={(value, form) => {
        if (!value) return;
        const price = tierOf(value);
        if (!price) return;
        if (price.minQty > qty) form.setValue(`${path}.quantity` as "lines.0.quantity", price.minQty, { shouldDirty: true });
        form.setValue(`${path}.unitPrice` as "lines.0.unitPrice", price.fixedPrice, { shouldDirty: true });
      }}
    />
  );
}

/** Precio: el de la lista elegida o uno libre; escribir otro precio lo deja como libre. */
function LinePrice({ path, readOnly, isBlocked }: { path: string; readOnly: boolean; isBlocked: (productId: string) => boolean }) {
  const { control } = useFormContext<Values>();
  const [productId, pricelist, quantity, clientList] = useWatch({
    control,
    name: [`${path}.productId` as "lines.0.productId", `${path}.pricelist` as "lines.0.pricelist", `${path}.quantity` as "lines.0.quantity", "priceList"],
  });
  const [listName, unitPrice] = useWatch({ control, name: [`${path}.priceListName` as "lines.0.priceListName", `${path}.unitPrice` as "lines.0.unitPrice"] });
  const missing = productId && clientList && isBlocked(productId) ? missingListPrice({ pricelist, quantity }, clientList) : null;
  if (missing) return <span className="cell-text text-error font-semibold" title={missing}>{missing}</span>;
  // Solo lectura por permiso: el precio sale de la lista elegida
  if (readOnly) return <span className="cell-text text-right tabular-nums">{unitPrice !== null && unitPrice !== undefined ? saleMoney(unitPrice) : "-"}</span>;
  return (
    <div className="min-w-0 flex-1" title={listName ? undefined : "Precio libre (no sale de una lista)"}>
      <FieldNumber<Values>
        name={`${path}.unitPrice` as "lines.0.unitPrice"}
        // La columna Lista ya dice «Libre»; aquí basta el color
        className={listName ? "" : "text-warning"}
        widget="monetary"
        currency="MXN"
        onChange={(value, form) => {
          const current = form.getValues(`${path}.priceListName` as "lines.0.priceListName") as string | null;
          if (!current) return;
          const pricelist = form.getValues(`${path}.pricelist` as "lines.0.pricelist") as IProductPriceOption[];
          const quantity = (form.getValues(`${path}.quantity` as "lines.0.quantity") as number | null) ?? 0;
          // Otro precio que el de la lista: queda como libre
          if (priceFor(pricelist, current, quantity)?.fixedPrice !== value)
            form.setValue(`${path}.priceListName` as "lines.0.priceListName", null, { shouldDirty: true });
        }}
      />
    </div>
  );
}

/** Descuento en solo lectura (permiso). */
function DiscountText({ path }: { path: string }) {
  const { control } = useFormContext<Values>();
  const discount = useWatch({ control, name: `${path}.discount` as "lines.0.discount" });
  return <span className="cell-text text-right tabular-nums">{discount ? `${discount} %` : "-"}</span>;
}

/** Totales al pie. */
function Totals({ taxes }: { taxes: ISaleTaxOption[] }) {
  const { control } = useFormContext<Values>();
  const [lines, currency] = useWatch({ control, name: ["lines", "currency"] });
  const money = (value: number) => `${saleMoney(value)}${currency === "USD" ? " USD" : ""}`;
  const sums = (lines ?? []).reduce(
    (acc, line) => {
      const amounts = saleLineAmounts(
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
      <dd className="text-right tabular-nums">{money(sums.subtotal)}</dd>
      <dt className="text-base-content/70">Impuestos</dt>
      <dd className="text-right tabular-nums">{money(sums.taxTotal)}</dd>
      <dt className="font-semibold">Total</dt>
      <dd className="text-right font-semibold tabular-nums">{money(sums.total)}</dd>
    </dl>
  );
}

/**
 * Cotización y pedido de venta (el mismo documento). Se edita mientras es cotización; desde que se guarda tiene
 * folio. Confirmar revisa vigencia y crédito y aparta existencia; lo que falta queda en backorder.
 */
export default function SaleOrderForm({
  order,
  warehouses,
  taxes,
  salespeople,
  defaultPriceList,
  requirePriceList = false,
  shippingMethods,
  maxDiscount,
  clientWithholdingsOn = "services",
  canEdit,
  can,
  defaults = {},
  fieldAccess = {},
  shipments = [],
  currency = { enabled: false, allowOverride: false },
}: {
  order?: ISaleOrder;
  warehouses: ISaleWarehouseOption[];
  taxes: ISaleTaxOption[];
  salespeople: { id: string; name: string; email: string }[];
  // Lista de Configuración de Ventas para clientes sin lista
  defaultPriceList: string | null;
  // Configuración de Ventas: a un cliente sin lista no se le cotiza
  requirePriceList?: boolean;
  shippingMethods: IShippingMethod[];
  // Tope de descuento sin autorización (Configuración de Ventas)
  maxDiscount: number;
  // Configuración de Ventas: las retenciones del cliente van solo en servicios o en todos los renglones
  clientWithholdingsOn?: "services" | "all";
  canEdit: boolean;
  can: SaleOperations;
  // Campos restringidos de Usuarios › Permisos (precio y descuento del renglón)
  fieldAccess?: FieldAccess;
  // Envíos del pedido (surtido y entrega)
  shipments?: IShipment[];
  // Multimoneda de la empresa: vender en dólares y si se puede capturar otro tipo de cambio
  currency?: { enabled: boolean; allowOverride: boolean };
  // Alta: almacén de ventas de la sucursal actual, vendedor (sesión), vigencia y forma de envío predeterminada
  defaults?: { warehouseId?: string; attendedById?: string; validityDays?: number; shippingMethodId?: string | null };
}) {
  const isCreate = !order;
  const router = useRouter();
  // Precio del renglón: editable (precio libre) salvo que el permiso lo deje de solo lectura u oculto
  const priceReadOnly = !!fieldAccess.unitPrice;
  const discountHidden = fieldAccess.discount === "hidden";
  const discountReadOnly = fieldAccess.discount === "readonly";
  const methods = useZodForm(saleOrderSchema, { defaultValues: toSaleOrderValues(order, defaults) });
  const showError = useActionError(methods.setError);
  const editable = isCreate || (canEdit && isSaleQuotation(order.status));
  const [clientId, clientLabel, warehouseId, shippingMethodId, creditDays, currencyValue] = useWatch({
    control: methods.control,
    name: ["clientId", "clientLabel", "warehouseId", "shippingMethodId", "creditDays", "currency"],
  });

  // Productos y clientes de las búsquedas (mapas estables entre renders)
  const [products] = useState(() => new Map<string, ISaleProductOption>());
  // Servicios del pedido guardado: por producto y, por renglón, cuándo se realizó
  const [services] = useState(() => {
    const map = new Map<string, string | null>();
    for (const line of order?.lines ?? []) {
      if (!line.isService) continue;
      map.set(line.productId, null);
      map.set(`line:${line.id}`, line.serviceDoneAt ? new Date(line.serviceDoneAt).toLocaleDateString("es-MX", { timeZone: "America/Mexico_City" }) : null);
    }
    return map;
  });
  const isService = (productId: string) => products.get(productId)?.type === "service" || services.has(productId);
  const [clients] = useState(() => new Map<string, ISaleClientOption>());
  const [client, setClient] = useState<ISaleClientOption | null>(null);
  const missingPriceList = requirePriceList && !!client && !client.priceList ? `${client.name} no tiene lista de precios: asígnala en su ficha para poder cotizarle.` : null;
  // Ficha: datos del cliente (direcciones y crédito) para editar
  useEffect(() => {
    if (!order) return;
    fetchSaleClientOptions(order.client.code).then((res) => {
      const found = (res.data ?? []).find((item) => item.id === order.client.id);
      if (found) {
        clients.set(found.id, found);
        setClient(found);
      }
    });
  }, [order, clients]);

  // Retenciones del cliente en un renglón nuevo: igual que el back al guardar (servicios o todos los renglones)
  const withholdingsOf = (found: ISaleClientOption | null | undefined, type: "good" | "service" | undefined) =>
    found && (clientWithholdingsOn === "all" || type === "service") ? found.withholdingTaxIds : [];
  const withholdingsFor = (product: ISaleProductOption) => withholdingsOf(client, product.type);

  // Al cambiar de cliente, los renglones nuevos cambian sus retenciones por las del nuevo (los guardados no se tocan)
  const swapWithholdings = (previous: ISaleClientOption | null, next: ISaleClientOption | null) => {
    methods.getValues("lines").forEach((line, index) => {
      if (line.id || !line.productId) return;
      const type = products.get(line.productId)?.type;
      const old = new Set(withholdingsOf(previous, type));
      const taxIds = [...new Set([...(line.taxIds ?? []).filter((id) => !old.has(id)), ...withholdingsOf(next, type)])];
      if (taxIds.join() !== (line.taxIds ?? []).join()) methods.setValue(`lines.${index}.taxIds`, taxIds, { shouldDirty: true });
    });
  };

  const loadProducts = async (search: string) => {
    const res = await fetchSaleProductOptions(search, warehouseId || undefined);
    (res.data ?? []).forEach((product) => products.set(product.id, product));
    return (res.data ?? []).map((product) => ({
      value: product.id,
      label: product.sku || product.name,
      hint: [product.sku ? product.name : null, product.available !== null ? `disp. ${product.available}` : null].filter(Boolean).join(" · ") || undefined,
    }));
  };
  const loadClients = async (search: string) => {
    const res = await fetchSaleClientOptions(search);
    (res.data ?? []).forEach((item) => clients.set(item.id, item));
    return (res.data ?? []).map((item) => ({
      value: item.id,
      label: `${item.code} · ${item.name}`,
      hint: [item.rfc, item.creditDays ? `${item.creditDays} días` : "contado"].filter(Boolean).join(" · "),
    }));
  };

  const attendedOptions = salespeople.map((user) => ({ value: user.id, label: user.name, hint: user.email }));
  if (order?.attendedById && !attendedOptions.some((option) => option.value === order.attendedById))
    attendedOptions.push({ value: order.attendedById, label: order.attendedByName ?? "Usuario desactivado", hint: "desactivado" });
  const warehouseOptions = warehouses.map((item) => ({
    value: item.id,
    label: `${item.code} · ${item.name}`,
    hint: item.salesDefault ? "de ventas" : undefined,
  }));
  if (order && !warehouseOptions.some((option) => option.value === order.warehouseId))
    warehouseOptions.push({ value: order.warehouseId, label: `${order.warehouseCode ?? ""} · ${order.warehouseName ?? ""}`, hint: undefined });
  const taxOptions = taxes.map((tax) => ({ value: tax.id, label: tax.name }));
  const shippingOptions = shippingMethods.filter((item) => item.active).map((item) => ({ value: item.id, label: item.name }));
  if (order?.shippingMethod && !shippingOptions.some((option) => option.value === order.shippingMethod!.id))
    shippingOptions.push({ value: order.shippingMethod.id, label: `${order.shippingMethod.name} (archivada)` });
  const shippingKind =
    shippingMethods.find((item) => item.id === shippingMethodId)?.kind ??
    (order?.shippingMethod?.id === shippingMethodId ? order?.shippingMethod?.kind : undefined);
  const addresses = client?.deliveryAddresses ?? (order?.deliveryAddress ? [{ ...order.deliveryAddress, isDefault: false }] : []);
  const addressOptions = addresses.map((item) => ({ value: item.id, label: item.alias, hint: addressText(item) }));

  const onSubmit = async (values: SaleOrderSchemaType) => {
    const input = toSaleOrderInput(values);
    const res = await withLoading(order ? updateSaleOrder(order.id, input) : createSaleOrder(input), "Guardando cotización...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    if (isCreate && res.data) router.push(saleHref(res.data.id, res.data.status));
    else router.refresh();
  };

  const guardDirty = () => {
    if (methods.formState.isDirty) {
      modalError("Guarda los cambios antes de cambiar el estado.");
      return true;
    }
    return false;
  };

  const flow = async (step: "send" | "draft" | "cancel" | "refresh" | "reserve") => {
    if (!order || guardDirty()) return;
    let reason: string | undefined;
    if (step === "cancel") {
      const text = await modalPrompt(`Se cancela ${order.folio}; conserva su folio y libera lo apartado. ¿Por qué se cancela?`, {
        title: "Cancelar",
        label: "Motivo",
        minLength: 3,
        maxLength: 300,
        confirmText: "Cancelar",
      });
      if (text === null) return;
      reason = text.trim();
    }
    const res = await withLoading(saleFlow(order.id, step, reason), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    if (res.data && res.data.status !== order.status) router.push(saleHref(res.data.id, res.data.status));
    else router.refresh();
  };

  const confirm = async () => {
    if (!order || guardDirty()) return;
    const ok = await modalConfirm(
      `${order.folio} pasa a pedido por ${saleMoney(order.total)}: se aparta lo disponible y lo que falte queda pendiente (backorder). Ya no se editan cantidades ni precios.`,
      { title: "¿Confirmar el pedido?", confirmText: "Confirmar" },
    );
    if (!ok) return;
    let res = await withLoading(confirmSaleOrder(order.id), "Confirmando...");
    // Rebasa el límite de crédito: lo libera quien tiene la acción
    if (!res.success && res.status === 409 && res.dataExtra?.credit) {
      if (!can.releaseCredit) return modalError(`${res.message}. Pide a quien tenga Liberar crédito que lo confirme.`);
      const release = await modalConfirm(`${res.message}. ¿Liberar el crédito y confirmar? Quedará registrado.`, {
        title: "Límite de crédito",
        confirmText: "Liberar y confirmar",
        danger: true,
      });
      if (!release) return;
      res = await withLoading(confirmSaleOrder(order.id, true), "Confirmando...");
    }
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    if (res.data) router.push(saleHref(res.data.id, res.data.status));
  };

  const completeServices = async () => {
    if (!order || guardDirty()) return;
    const ok = await modalConfirm(`¿Marcar como realizados los servicios pendientes de ${order.folio}? Quedan listos para facturar.`, {
      title: "Servicios realizados",
      confirmText: "Marcar realizados",
    });
    if (!ok) return;
    const res = await withLoading(completeSaleServices(order.id), "Guardando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const status = order?.status;
  const delivered = !!order?.lines?.some((line) => line.deliveredQuantity > 0 || line.invoicedQuantity > 0);
  const isOpen = status === "confirmed" || status === "partial_invoiced";

  return (
    <>
      {order && (
        <div className="mb-3 flex flex-wrap justify-end gap-2">
          <ConditionalRender cond={can.pdf}>
            <PdfButtons kind="sale" id={order.id} isDirty={() => methods.formState.isDirty} />
          </ConditionalRender>
          <ConditionalRender cond={can.email && status !== "cancelled"}>
            <OrderEmailButton kind="sale" id={order.id} folio={order.folio} isDirty={() => methods.formState.isDirty} />
            <DocumentWhatsappButton
              target={{ kind: "saleOrder", id: order.id }}
              title={`Enviar ${order.folio} por WhatsApp`}
              className="btn btn-outline btn-sm"
              label="Enviar por WhatsApp"
              isDirty={() => methods.formState.isDirty}
            />
          </ConditionalRender>
          {order.expired && editable && (
            <button type="button" className="btn btn-outline btn-warning btn-sm" onClick={() => flow("refresh")}>
              <RefreshCw className="size-4" />
              Actualizar precios y vigencia
            </button>
          )}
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
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={confirm}
              disabled={order.expired}
              title={order.expired ? "Cotización vencida: actualiza los precios" : undefined}
            >
              <CheckCircle2 className="size-4" />
              Confirmar pedido
            </button>
          )}
          {isOpen && order.pendingServices > 0 && can.completeServices && (
            <button type="button" className="btn btn-outline btn-sm" onClick={completeServices}>
              <Wrench className="size-4" />
              Servicios realizados ({order.pendingServices})
            </button>
          )}
          {isOpen && order.backorder && can.confirm && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => flow("reserve")}>
              <PackageSearch className="size-4" />
              Apartar lo que falta
            </button>
          )}
          {(status === "draft" || status === "sent" || status === "confirmed") && !delivered && can.cancel && (
            <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => flow("cancel")}>
              <Ban className="size-4" />
              Cancelar
            </button>
          )}
        </div>
      )}
      {order?.expired && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          Cotización vencida el {order.validUntil}: para confirmarla actualiza los precios (toma los de lista de hoy y renueva la vigencia).
        </div>
      )}
      {order?.creditRelease && (
        <div role="note" className="alert alert-soft mb-3 text-sm">
          Crédito liberado por {order.creditRelease.byName ?? "-"}: {saleMoney(order.creditRelease.exposure)} comprometido contra un límite de{" "}
          {saleMoney(order.creditRelease.creditLimit)}.
        </div>
      )}
      {order?.closeReason && (
        <div role="note" className="alert alert-soft mb-3 text-sm">
          Cancelado: {order.closeReason}
        </div>
      )}
      {editable && missingPriceList && (
        <div role="alert" className="alert alert-error alert-soft mb-3 text-sm">
          {missingPriceList}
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
        <FormFields disabled={!editable}>
          <div className="flex flex-col gap-6">
            <FormGroup md={2} lg={3}>
              <FieldMany2one<Values>
                name="clientId"
                label="Cliente *"
                options={clientId ? [{ value: clientId, label: clientLabel || clientId }] : []}
                loadOptions={loadClients}
                placeholder="Buscar cliente"
                emptySearchText="Escribe código, nombre o RFC"
                onChange={(value, form) => {
                  const found = value ? clients.get(value) : undefined;
                  swapWithholdings(client, found ?? null);
                  setClient(found ?? null);
                  form.setValue("clientLabel", found ? `${found.code} · ${found.name}` : "");
                  if (!found) return;
                  // Propone lo del cliente: lista de precios, condición y forma de pago, envío y dirección
                  form.setValue("priceList", found.priceList, { shouldDirty: true });
                  form.setValue("creditDays", found.creditDays, { shouldDirty: true });
                  form.setValue("paymentForm", found.paymentForm, { shouldDirty: true });
                  form.setValue("paymentMethod", found.paymentMethod, { shouldDirty: true });
                  // Sin uso de CFDI en el cliente: Gastos en general (el más usado)
                  form.setValue("cfdiUse", found.cfdiUse ?? DEFAULT_CFDI_USE, { shouldDirty: true });
                  form.setValue("salespersonName", found.salespersonName);
                  if (found.shippingMethodId && shippingMethods.some((item) => item.id === found.shippingMethodId && item.active)) {
                    form.setValue("shippingMethodId", found.shippingMethodId, { shouldDirty: true });
                  }
                  form.setValue("deliveryAddressId", found.deliveryAddresses.find((item) => item.isDefault)?.id ?? null, { shouldDirty: true });
                }}
              />
              <FieldText<Values> name="clientReference" label="Referencia del cliente" maxLength={80} hint="Su orden de compra" />
              <PriceListDisplay defaultPriceList={defaultPriceList} required={requirePriceList} />
              {(currency.enabled || order?.currency === "USD") && (
                <>
                  <FieldSelect<Values>
                    name="currency"
                    label="Moneda"
                    options={[
                      { value: "MXN", label: "MXN · Pesos" },
                      { value: "USD", label: "USD · Dólares" },
                    ]}
                    hint="Al guardar se recalculan los precios de lista en la moneda"
                    onChange={async (value, form) => {
                      form.setValue("exchangeRateManual", false);
                      if (value !== "USD") return form.setValue("exchangeRate", null, { shouldDirty: true });
                      const res = await fetchExchangeRate((form.getValues("date") as string) || undefined);
                      form.setValue("exchangeRate", res.data?.rate ?? null, { shouldDirty: true });
                      if (!res.success) await modalError(res.message);
                    }}
                  />
                  <ConditionalRender cond={currencyValue === "USD"}>
                    <FieldNumber<Values>
                      name="exchangeRate"
                      label="Tipo de cambio"
                      decimals={4}
                      readOnly={!currency.allowOverride}
                      hint={currency.allowOverride ? "El del día; puedes capturar el pactado" : "El del día (DOF)"}
                      onChange={(_value, form) => form.setValue("exchangeRateManual", true)}
                    />
                  </ConditionalRender>
                </>
              )}
              <FieldMany2one<Values> name="warehouseId" label="Sale de *" options={warehouseOptions} placeholder="Elige el almacén" />
              <ReadOnlyValue name="salespersonName" label="Vendedor" hint="El asignado al cliente" empty="Sin vendedor asignado" />
              <FieldMany2one<Values> name="attendedById" label="Atendió" options={attendedOptions} allowClear placeholder="Quién atiende la venta" />
              <FieldDate<Values> name="date" label="Fecha *" />
              <FieldDate<Values> name="validUntil" label="Vigencia" />
              <FieldDate<Values> name="expectedDate" label="Fecha de entrega" />
              <FieldNumber<Values>
                name="creditDays"
                label="Condición de pago (días)"
                decimals={0}
                hint={
                  (creditDays ?? 0) === 0
                    ? "Contado"
                    : client
                      ? `Crédito; el cliente tiene ${client.creditDays ? `${client.creditDays} días` : "contado"}${client.creditLimit !== null ? ` y límite de ${saleMoney(client.creditLimit)}` : ""}`
                      : "Días de crédito"
                }
              />
              <FieldMany2one<Values>
                name="shippingMethodId"
                label="Forma de envío"
                options={shippingOptions}
                allowClear
                placeholder="Elige la forma de envío"
              />
              {needsAddress(shippingKind) && (
                <FieldMany2one<Values>
                  name="deliveryAddressId"
                  label="Dirección de entrega *"
                  options={addressOptions}
                  placeholder={clientId ? "Elige la dirección" : "Primero elige el cliente"}
                  emptySearchText="El cliente no tiene direcciones de entrega"
                />
              )}
            </FormGroup>

            <FormGroup md={3} title="Datos fiscales" description="Para la factura; se proponen los del cliente.">
              <FieldMany2one<Values> name="paymentForm" label="Forma de pago" options={PAYMENT_FORMS} allowClear placeholder="Buscar forma de pago" />
              <FieldMany2one<Values> name="paymentMethod" label="Método de pago" options={PAYMENT_METHODS} allowClear placeholder="PUE o PPD" />
              <FieldMany2one<Values> name="cfdiUse" label="Uso de CFDI" options={CFDI_USES} allowClear placeholder="Buscar uso" />
              <FieldBoolean<Values>
                name="noInvoice"
                label="No requiere factura"
                info="Venta de mostrador: entra en la factura global a público en general. Si el cliente la pide después, se factura a su nombre."
              />
            </FormGroup>

            <FieldOne2many<Values>
              name="lines"
              label="Renglones"
              variant="grid"
              columnsKey="sale-lines"
              max={500}
              addLabel="Agregar producto"
              emptyText="Agrega los productos que se venden."
              newRow={() => ({ ...newSaleLine() })}
              columns={[
                {
                  key: "product",
                  label: "SKU *",
                  className: "min-w-44",
                  render: (path) => <LineProduct path={path} loadProducts={loadProducts} products={products} withholdingsFor={withholdingsFor} requirePriceList={requirePriceList} />,
                },
                { key: "description", label: "Descripción", className: "min-w-56", optional: true, render: (path) => <LineDescription path={path} /> },
                {
                  key: "available",
                  label: "Disponible",
                  className: "w-24 text-right",
                  optional: true,
                  render: (path) => <LineAvailable path={path} products={products} services={services} />,
                },
                { key: "quantity", label: "Cantidad *", className: "w-28", render: (path) => <LineQuantity path={path} /> },
                { key: "priceList", label: "Lista", className: "min-w-36", render: (path) => <LinePriceList path={path} /> },
                { key: "unitPrice", label: "Precio *", className: "w-36", render: (path) => <LinePrice path={path} readOnly={priceReadOnly} isBlocked={(productId) => editable && requirePriceList && !isService(productId)} /> },
                // Descuento: oculto por defecto (se muestra con Columnas); sin él por permiso, no sale
                ...(discountHidden
                  ? []
                  : [
                      {
                        key: "discount",
                        label: `Desc. % (tope ${maxDiscount})`,
                        className: "w-28",
                        optional: true,
                        defaultHidden: true,
                        render: (path: string) =>
                          discountReadOnly ? (
                            <DiscountText path={path} />
                          ) : (
                            <FieldNumber<Values> name={`${path}.discount` as "lines.0.discount"} decimals={2} />
                          ),
                      },
                    ]),
                {
                  key: "taxes",
                  label: "Impuestos",
                  className: "min-w-40",
                  optional: true,
                  defaultHidden: true,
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
                {
                  key: "subtotal",
                  label: "Subtotal",
                  className: "w-32 text-right",
                  optional: true,
                  render: (path) => <LineAmount path={path} taxes={taxes} show="subtotal" />,
                },
                {
                  key: "total",
                  label: "Total + IVA",
                  className: "w-32 text-right",
                  optional: true,
                  render: (path) => <LineAmount path={path} taxes={taxes} show="total" />,
                },
              ]}
            />

            {editable && requirePriceList && <MissingPricesAlert isService={isService} />}
            <Totals taxes={taxes} />

            {/* Autorizaciones de precio y descuento de los renglones guardados */}
            {order?.lines?.some((line) => line.priceAuthorizedBy || line.discountAuthorizedBy) && (
              <div className="text-base-content/70 text-xs">
                {order.lines
                  .filter((line) => line.priceAuthorizedBy || line.discountAuthorizedBy)
                  .map((line) => (
                    <p key={line.id}>
                      {line.product?.sku ?? line.description}:{" "}
                      {[
                        line.priceAuthorizedBy && `precio autorizado por ${line.priceAuthorizedBy}`,
                        line.discountAuthorizedBy && `descuento autorizado por ${line.discountAuthorizedBy}`,
                      ]
                        .filter(Boolean)
                        .join("; ")}
                    </p>
                  ))}
              </div>
            )}

            {/* Pedido: apartado y backorder por renglón */}
            {order && !isSaleQuotation(order.status) && order.status !== "cancelled" && !!order.lines?.length && (
              <div className="overflow-x-auto">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold">Apartado y surtido</h3>
                  <SaleAuditButton orderId={order.id} orderFolio={order.folio ?? ""} />
                  {order.toPick > 0 && (
                    <Link href={`${SALE_SHIPMENTS_PATH}?tab=topick`} className="link link-primary text-xs">
                      Por surtir: {order.toPick}
                    </Link>
                  )}
                </div>
                {!!shipments.length && (
                  <div className="mb-3 flex flex-wrap gap-2 text-sm">
                    <span className="text-base-content/70">Envíos:</span>
                    {shipments.map((shipment) => (
                      <Link key={shipment.id} href={shipmentHref(shipment.id)} className="flex items-center gap-1">
                        <span className="link font-mono">{shipment.folio}</span>
                        <span className={`badge badge-soft badge-xs ${SHIPMENT_STATUS_BADGE[shipment.status]}`}>{SHIPMENT_STATUS_LABELS[shipment.status]}</span>
                      </Link>
                    ))}
                  </div>
                )}
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th className="w-10 text-right">#</th>
                      <th>Producto</th>
                      <th className="text-right">Pedido</th>
                      <th className="text-right">Apartado</th>
                      <th className="text-right">Surtido</th>
                      <th className="text-right">Salió</th>
                      <th className="text-right">Entregado</th>
                      <th className="text-right">Backorder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((line) => {
                      const backorder = Math.max(line.quantity - line.reservedQuantity - line.exitedQuantity, 0);
                      return (
                        <tr key={line.id}>
                          <td className="text-base-content/60 text-right tabular-nums">{line.number}</td>
                          <td>{line.description}</td>
                          <td className="text-right tabular-nums">{line.quantity}</td>
                          <td className="text-right tabular-nums">{line.reservedQuantity || "-"}</td>
                          <td className="text-right tabular-nums">{line.pickedQuantity || "-"}</td>
                          <td className="text-right tabular-nums">{line.exitedQuantity || "-"}</td>
                          <td className="text-right tabular-nums">{line.deliveredQuantity || "-"}</td>
                          <td className={`text-right tabular-nums ${backorder > 0 ? "text-warning font-semibold" : ""}`}>{backorder || "-"}</td>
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

            {order && <StatusHistory items={order.statusHistory ?? []} labels={SALE_STATUS_LABELS} />}
          </div>
        </FormFields>
      </FormLayout>
      {order && <EmailLog emails={order.emails ?? []} />}
    </>
  );
}
