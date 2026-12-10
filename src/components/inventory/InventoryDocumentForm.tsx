"use client";

import { ArrowRightLeft, Ban, CheckCircle2, PackageMinus, PackagePlus, Send, ShieldCheck, Undo2 } from "lucide-react";
import TransferReceipt from "./TransferReceipt";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import {
  applyInventoryDocument,
  approveInventoryDocument,
  cancelInventoryDocument,
  rejectInventoryDocument,
  requestInventoryApproval,
  createInventoryDocument,
  fetchInventoryLocations,
  searchInventoryProducts,
  updateInventoryDocument,
} from "@/app/actions/inventory-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRecordList from "@/components/ui/form/FieldRecordList";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalConfirm, modalError, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  moneyText,
  quantityText,
  VALUED_WAREHOUSE_USES,
  type IInventoryDocument,
  type IInventoryLocation,
  type IInventoryProduct,
  type IInventoryWarehouse,
  type InventoryDocumentType,
  DOCUMENT_TYPE_LABELS,
} from "@/lib/inventory/interface";
import { inventoryDocumentHref, inventoryTabHref } from "@/lib/inventory/routes";
import {
  inventoryDocumentSchema,
  lineEntry,
  newLine,
  toInventoryDocumentInput,
  toInventoryDocumentValues,
  type InventoryDocumentSchemaInput,
  type InventoryDocumentSchemaType,
} from "@/schemas/inventory-document.schema";

type Values = InventoryDocumentSchemaInput;

const productLabel = (product: IInventoryProduct) => `${product.sku ? `${product.sku} · ` : ""}${product.name}`;
const TRACKING_TEXT = { none: "", lot: "por lote", serial: "por serie" } as const;

/** Campos de un renglón (en el diálogo de FieldRecordList): cambian según la trazabilidad del producto. */
function LineFields({
  path,
  locations,
  destLocations,
  products,
}: {
  path: string;
  locations: IInventoryLocation[];
  // Traspaso: ubicaciones del almacén destino (vacío si no las controla)
  destLocations: IInventoryLocation[];
  products: Map<string, IInventoryProduct>;
}) {
  const { control } = useFormContext<Values>();
  const p = (key: string) => `${path}.${key}` as "lines.0.productId";
  const [productId, label, tracking, expiryTracking, uom] = useWatch({ control, name: [p("productId"), p("productLabel"), p("tracking"), p("expiryTracking"), p("uom")] }) as unknown as [
    string,
    string,
    string,
    boolean,
    string | null,
  ];
  const usesLocations = useWatch({ control, name: "usesLocations" });
  const valued = useWatch({ control, name: "valued" });
  const mode = useWatch({ control, name: "mode" });
  const direction = useWatch({ control, name: p("direction") as "lines.0.direction" });
  const entry = lineEntry(mode, direction);
  const isTransfer = useWatch({ control, name: "isTransfer" });
  const requiredDest = useWatch({ control, name: "requiredDest" });
  const [warehouseId, destWarehouseId] = useWatch({ control, name: ["warehouseId", "destWarehouseId"] }) as unknown as [string, string | null];

  const loadProducts = async (search: string) => {
    const res = await searchInventoryProducts(search);
    for (const product of res.data ?? []) products.set(product.id, product);
    return (res.data ?? []).map((product) => ({ value: product.id, label: productLabel(product), hint: [product.uom, TRACKING_TEXT[product.tracking]].filter(Boolean).join(" · ") }));
  };

  return (
    <FormGroup md={2}>
      {mode === "byDirection" && (
        <div className="md:col-span-2">
          <FieldSelect<Values>
            name={p("direction")}
            label="Tipo de ajuste *"
            options={[
              { value: "in", label: "Sobrante (entra)" },
              { value: "out", label: "Faltante (sale)" },
            ]}
            placeholder="Elige"
          />
        </div>
      )}
      <div className="md:col-span-2">
        <FieldMany2one<Values>
          name={p("productId")}
          label="Producto *"
          options={productId ? [{ value: productId, label: label || productId }] : []}
          loadOptions={loadProducts}
          placeholder="Busca por SKU, nombre o marca"
          emptySearchText="Escribe para buscar"
          onChange={(value, form) => {
            const product = value ? products.get(value) : undefined;
            const set = (key: string, next: unknown) => form.setValue(p(key), next as never, { shouldDirty: true });
            set("productLabel", product ? productLabel(product) : "");
            set("tracking", product?.tracking ?? "none");
            set("expiryTracking", product?.expiryTracking ?? false);
            set("uom", product?.uom ?? null);
            set("decimals", product?.decimals ?? 0);
            set("lotName", "");
            set("expiryDate", null);
            set("serialsText", "");
            // Propone la ubicación fija del producto en el almacén (si la tiene y está en la lista)
            const fixedIn = (id: string | null | undefined, list: IInventoryLocation[]) => {
              const fixed = product?.fixedLocations?.find((item) => item.warehouseId === id)?.locationId;
              return fixed && list.some((location) => location.id === fixed) ? fixed : null;
            };
            const origin = usesLocations ? fixedIn(warehouseId, locations) : null;
            if (origin) set("locationId", origin);
            const dest = isTransfer ? fixedIn(destWarehouseId, destLocations) : null;
            if (dest) set("destLocationId", dest);
          }}
        />
      </div>
      {usesLocations && (
        <FieldMany2one<Values>
          name={p("locationId")}
          label="Ubicación *"
          options={locations.map((location) => ({ value: location.id, label: location.fullCode, hint: location.name }))}
          placeholder="Elige la ubicación"
        />
      )}
      <ConditionalRender cond={tracking === "lot"}>
        <FieldText<Values> name={p("lotName")} label="Lote *" maxLength={60} hint={entry ? undefined : "El lote del que sale"} />
      </ConditionalRender>
      <ConditionalRender cond={entry && tracking === "lot" && expiryTracking}>
        <FieldDate<Values> name={p("expiryDate")} label="Caducidad *" />
      </ConditionalRender>
      {tracking === "serial" ? (
        <div className="md:col-span-2">
          <FieldTextarea<Values>
            name={p("serialsText")}
            label="Números de serie *"
            rows={4}
            maxLength={60000}
            hint={`Uno por renglón (o separados por coma). Cada serie es una pieza${entry ? "" : " y debe estar en este almacén"}.`}
          />
        </div>
      ) : (
        <FieldNumber<Values> name={p("quantity")} label={`Cantidad *${uom ? ` (${uom})` : ""}`} widget="float" decimals={4} hint="En la unidad base del producto" />
      )}
      {isTransfer && destLocations.length > 0 && (
        <FieldMany2one<Values>
          name={p("destLocationId")}
          label={requiredDest ? "Ubicación destino *" : "Ubicación destino"}
          options={destLocations.map((location) => ({ value: location.id, label: location.fullCode, hint: location.name }))}
          placeholder="Elige la ubicación destino"
          allowClear
          hint={requiredDest ? undefined : "Entre sucursales se puede elegir al recibir"}
        />
      )}
      {entry && (
        <FieldNumber<Values>
          name={p("unitCost")}
          label={mode === "entry" && valued ? "Costo unitario *" : "Costo unitario"}
          widget="monetary"
          currency="MXN"
          hint={
            !valued
              ? "Consignación de proveedor: solo informativo"
              : mode === "entry"
                ? "MXN, sin impuestos; entra al costo promedio"
                : "Vacío = entra al costo promedio vigente"
          }
        />
      )}
    </FormGroup>
  );
}

/**
 * Alta y ficha de un documento de inventario (hoy, la carga inicial). En borrador se edita; Aplicar le da folio y
 * genera los movimientos (todo o nada). Aplicado o cancelado queda en solo lectura.
 */
export default function InventoryDocumentForm({
  document,
  type: newType = "initial",
  warehouses,
  canCreate,
  canUpdate,
  canCancel,
}: {
  document?: IInventoryDocument;
  // Alta: carga inicial o consumo interno
  type?: InventoryDocumentType;
  warehouses: IInventoryWarehouse[];
  canCreate: boolean;
  canUpdate: boolean;
  canCancel: boolean;
}) {
  const router = useRouter();
  const isCreate = !document;
  const isDraft = !document || document.status === "draft";
  const type = document?.type ?? newType;
  const entry = type === "initial";
  const typeLabel = DOCUMENT_TYPE_LABELS[type].toLowerCase();
  const warehouseOf = (id: string) => warehouses.find((item) => item.id === id);
  const current = document ? warehouseOf(document.warehouseId) : undefined;
  // La ubicación destino es obligatoria en un traspaso de la misma sucursal (se aplica en un paso)
  const transferRule = (originId: string, destId: string) => {
    const origin = warehouseOf(originId);
    const dest = warehouseOf(destId);
    return !!dest?.usesLocations && !!origin && origin.branchId === dest.branchId;
  };
  const defaults = toInventoryDocumentValues(document, current ? { usesLocations: current.usesLocations, valued: VALUED_WAREHOUSE_USES.includes(current.type) } : null, type);
  if (type === "transfer" && document) defaults.requiredDest = transferRule(document.warehouseId, document.destWarehouseId ?? "");
  const methods = useZodForm(inventoryDocumentSchema, { defaultValues: defaults });
  const showError = useActionError(methods.setError);
  // Ubicaciones cargadas y de qué almacén son (si el almacén cambia, las anteriores ya no aplican)
  const [loaded, setLoaded] = useState<{ warehouseId: string; list: IInventoryLocation[] }>({ warehouseId: "", list: [] });
  const products = useRef(new Map<string, IInventoryProduct>()).current;
  const [warehouseId, destWarehouseId] = useWatch({ control: methods.control, name: ["warehouseId", "destWarehouseId"] });
  const locations = loaded.warehouseId === warehouseId ? loaded.list : [];
  const [destLoaded, setDestLoaded] = useState<{ warehouseId: string; list: IInventoryLocation[] }>({ warehouseId: "", list: [] });
  const destLocations = destLoaded.warehouseId === destWarehouseId ? destLoaded.list : [];

  // Ubicaciones del almacén elegido (solo si las controla)
  useEffect(() => {
    if (!warehouseOf(warehouseId)?.usesLocations) return;
    let alive = true;
    fetchInventoryLocations(warehouseId).then((res) => alive && setLoaded({ warehouseId, list: res.data ?? [] }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warehouseId]);

  // Traspaso: ubicaciones del destino
  useEffect(() => {
    if (type !== "transfer" || !destWarehouseId || !warehouseOf(destWarehouseId)?.usesLocations) return;
    let alive = true;
    fetchInventoryLocations(destWarehouseId).then((res) => alive && setDestLoaded({ warehouseId: destWarehouseId, list: res.data ?? [] }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destWarehouseId]);

  const sameBranchTransfer = type === "transfer" && !!warehouseOf(warehouseId) && warehouseOf(warehouseId)?.branchId === warehouseOf(destWarehouseId)?.branchId;

  const warehouseOptions = warehouses
    .filter((item) => item.type !== "transit" && (item.active || item.id === document?.warehouseId))
    .map((item) => ({ value: item.id, label: `${item.code} · ${item.name}`, hint: item.branchName ?? undefined }));

  const onSubmit = async (values: InventoryDocumentSchemaType) => {
    const input = toInventoryDocumentInput(values);
    const res = await withLoading(document ? updateInventoryDocument(document.id, input) : createInventoryDocument({ ...input, type }), "Guardando borrador...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    toast.success(res.message);
    if (isCreate && res.data?.id) router.push(inventoryDocumentHref(res.data.id));
    else router.refresh();
  };

  const apply = async () => {
    if (!document) return;
    if (methods.formState.isDirty) return modalError("Guarda los cambios del borrador antes de aplicarlo.");
    const ok =
      type === "transfer"
        ? await modalConfirm(
            sameBranchTransfer
              ? `Salen ${document.lineCount} renglones de ${document.warehouseName} y entran a ${document.destWarehouseName} al costo promedio.`
              : `Salen ${document.lineCount} renglones de ${document.warehouseName} y quedan en tránsito hasta que ${document.destWarehouseName} los reciba.`,
            { title: sameBranchTransfer ? "¿Aplicar el traspaso?" : "¿Enviar el traspaso?", confirmText: sameBranchTransfer ? "Aplicar" : "Enviar" },
          )
        : await modalConfirm(
            `Se aplicarán ${document.lineCount} renglones en ${document.warehouseName}: se asigna el folio y entran al kardex. Un documento aplicado ya no se cambia.`,
            { title: "¿Aplicar la carga inicial?", confirmText: "Aplicar" },
          );
    if (!ok) return;
    const res = await withLoading(applyInventoryDocument(document.id), "Aplicando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  // Consumo interno: pedir autorización, autorizar (aplica) o rechazar (regresa a borrador)
  const requestApproval = async () => {
    if (!document) return;
    if (methods.formState.isDirty) return modalError("Guarda los cambios del borrador antes de pedir la autorización.");
    const ok = await modalConfirm("Lo revisa un autorizador de ajustes; mientras tanto ya no se edita.", { title: "¿Pedir la autorización?", confirmText: "Pedir autorización" });
    if (!ok) return;
    const res = await withLoading(requestInventoryApproval(document.id), "Enviando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const approve = async () => {
    if (!document) return;
    const ok = await modalConfirm(`${document.lineCount} renglones en ${document.warehouseName}. Motivo: ${document.reason ?? "-"}`, {
      title: `¿Autorizar y aplicar el ${typeLabel}?`,
      confirmText: "Autorizar",
    });
    if (!ok) return;
    const res = await withLoading(approveInventoryDocument(document.id), "Aplicando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const reject = async () => {
    if (!document) return;
    const reason = await modalPrompt("Regresa a borrador para que lo corrijan.", { title: `Rechazar el ${typeLabel}`, label: "Motivo del rechazo", minLength: 3, maxLength: 300, confirmText: "Rechazar" });
    if (!reason) return;
    const res = await withLoading(rejectInventoryDocument(document.id, reason), "Rechazando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const cancel = async () => {
    if (!document) return;
    const ok = await modalConfirm("El documento queda cancelado y ya no se puede aplicar.", { title: "¿Cancelar el documento?", confirmText: "Cancelar documento", danger: true });
    if (!ok) return;
    const res = await withLoading(cancelInventoryDocument(document.id), "Cancelando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.push(inventoryTabHref("documents"));
  };

  const editable = isDraft && (isCreate ? canCreate : canUpdate);
  const pending = document?.status === "pending";

  return (
    <>
      {document?.rejectionReason && isDraft && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          <Undo2 className="size-5" />
          <span>
            Rechazado por {document.rejectedByName ?? "un autorizador"}: {document.rejectionReason}. Corrígelo y vuelve a pedir la autorización, o cancélalo.
          </span>
        </div>
      )}
      {pending && (
        <div role="note" className="alert alert-info alert-soft mb-3 text-sm">
          <ShieldCheck className="size-5" />
          <span>
            Esperando autorización{document?.requestedByName ? `; la pidió ${document.requestedByName}` : ""}. Motivo: {document?.reason}
          </span>
        </div>
      )}
      {document?.status === "in_transit" && canUpdate && <TransferReceipt document={document} destUsesLocations={!!warehouseOf(document.destWarehouseId ?? "")?.usesLocations} />}
      {document && (isDraft || pending) && (
        <div className="mb-3 flex flex-wrap justify-end gap-2">
          {canCancel && (
            <button type="button" className="btn btn-outline btn-error btn-sm" onClick={cancel}>
              <Ban className="size-4" />
              Cancelar
            </button>
          )}
          {isDraft && canUpdate && entry && (
            <button type="button" className="btn btn-primary btn-sm" onClick={apply}>
              <CheckCircle2 className="size-4" />
              Aplicar
            </button>
          )}
          {isDraft && canUpdate && type === "transfer" && (
            <button type="button" className="btn btn-primary btn-sm" onClick={apply}>
              <ArrowRightLeft className="size-4" />
              {sameBranchTransfer ? "Aplicar traspaso" : "Enviar"}
            </button>
          )}
          {isDraft && canUpdate && !entry && type !== "transfer" && (
            <button type="button" className="btn btn-primary btn-sm" onClick={requestApproval}>
              <Send className="size-4" />
              Pedir autorización
            </button>
          )}
          {pending && document.canApprove && (
            <>
              <button type="button" className="btn btn-outline btn-sm" onClick={reject}>
                <Undo2 className="size-4" />
                Rechazar
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={approve}>
                <ShieldCheck className="size-4" />
                Autorizar y aplicar
              </button>
            </>
          )}
        </div>
      )}
      <FormLayout fullHeight methods={methods} onSubmit={onSubmit} readMode={!isCreate} canEdit={editable} resetAfterSave={false} submitLabel="Guardar borrador">
        <FormFields disabled={!editable}>
          <div className="flex flex-col gap-6">
            <FormGroup md={2} lg={3}>
              <FieldMany2one<Values>
                name="warehouseId"
                label="Almacén *"
                options={warehouseOptions}
                placeholder="Elige el almacén"
                onChange={(value, form) => {
                  const warehouse = value ? warehouseOf(value) : undefined;
                  form.setValue("usesLocations", !!warehouse?.usesLocations);
                  form.setValue("valued", warehouse ? VALUED_WAREHOUSE_USES.includes(warehouse.type) : true);
                  // Las ubicaciones son del almacén anterior
                  form.getValues("lines").forEach((_line, index) => form.setValue(`lines.${index}.locationId`, null, { shouldDirty: true }));
                  form.setValue("requiredDest", transferRule(value ?? "", form.getValues("destWarehouseId")));
                }}
              />
              {type === "transfer" && (
                <FieldMany2one<Values>
                  name="destWarehouseId"
                  label="Almacén destino *"
                  options={warehouseOptions.filter((option) => option.value !== warehouseId)}
                  placeholder="Elige el destino"
                  hint={
                    destWarehouseId
                      ? sameBranchTransfer
                        ? "Misma sucursal: se aplica en un paso"
                        : "Otra sucursal: se envía y queda en tránsito hasta recibirlo"
                      : undefined
                  }
                  onChange={(value, form) => {
                    form.getValues("lines").forEach((_line, index) => form.setValue(`lines.${index}.destLocationId`, null, { shouldDirty: true }));
                    form.setValue("requiredDest", transferRule(form.getValues("warehouseId"), value ?? ""));
                  }}
                />
              )}
              <FieldDate<Values> name="date" label="Fecha *" />
              <FieldText<Values> name="notes" label="Notas" maxLength={500} />
              {!entry && (
                <div className="md:col-span-2 lg:col-span-3">
                  <FieldText<Values>
                    name="reason"
                    label="Motivo *"
                    maxLength={300}
                    placeholder={type === "adjustment" ? "Ej. Diferencias del conteo de diciembre" : "Ej. Material para demostración en planta"}
                    hint="Lo ve quien autoriza"
                  />
                </div>
              )}
            </FormGroup>

            <FieldRecordList<Values>
              name="lines"
              label="Renglones"
              hint={
                entry
                  ? "Cantidades en la unidad base del producto. Lote y caducidad, o números de serie, según el producto."
                  : type === "adjustment"
                    ? "Sobrantes (entran al costo promedio o al que captures) y faltantes (salen al promedio), en la unidad base."
                    : "Lo que sale del almacén, en la unidad base. Sale al costo promedio; no puede quedar existencia negativa."
              }
              itemLabel="Renglón"
              addLabel="Agregar renglón"
              emptyText="Sin renglones."
              max={2000}
              newRow={newLine}
              renderCard={(row) => {
                const serials = String(row.serialsText ?? "").split(/[\n,;]+/).filter((serial) => serial.trim()).length;
                const quantity = row.tracking === "serial" ? serials : Number(row.quantity ?? 0);
                const location = locations.find((item) => item.id === row.locationId)?.fullCode;
                const details = [
                  location ? `Ubicación ${location}` : "",
                  row.tracking === "lot" && row.lotName ? `Lote ${String(row.lotName)}${row.expiryDate ? ` · caduca ${String(row.expiryDate)}` : ""}` : "",
                  row.tracking === "serial" ? `${serials} series` : "",
                  row.destLocationId ? `Destino ${destLocations.find((item) => item.id === row.destLocationId)?.fullCode ?? ""}` : "",
                ].filter(Boolean);
                return (
                  <>
                    <p className="flex items-center gap-2 font-medium">
                      {entry || row.direction === "in" ? <PackagePlus className="size-4 shrink-0" aria-hidden="true" /> : <PackageMinus className="size-4 shrink-0" aria-hidden="true" />}
                      {!!row.direction && <span className={`badge badge-xs ${row.direction === "in" ? "badge-success" : "badge-error"}`}>{row.direction === "in" ? "Sobrante" : "Faltante"}</span>}
                      <span className="truncate">{String(row.productLabel || "Sin producto")}</span>
                    </p>
                    <p className="text-base-content/70 mt-1">
                      {quantityText(quantity, Number(row.decimals ?? 0))} {String(row.uom ?? "")}
                      {row.unitCost !== null && row.unitCost !== undefined ? ` × ${moneyText(Number(row.unitCost))} = ${moneyText(quantity * Number(row.unitCost))}` : ""}
                    </p>
                    {!!details.length && <p className="text-base-content/60 mt-1 text-xs">{details.join(" · ")}</p>}
                  </>
                );
              }}
              renderForm={(path) => <LineFields path={path} locations={locations} destLocations={destLocations} products={products} />}
            />
            {document && entry && <p className="text-base-content/70 text-right text-sm">Total de la carga: {moneyText(document.total)}</p>}
          </div>
        </FormFields>
      </FormLayout>
    </>
  );
}
