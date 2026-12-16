"use client";

import Link from "next/link";
import { ArrowRightLeft, Ban, CheckCircle2, ClipboardCheck, Send, ShieldCheck, Trash2, Undo2 } from "lucide-react";
import ShortageDialog, { type ShortageChoice, type ShortageLine } from "./ShortageDialog";
import StaffPanel, { type StaffValues } from "./StaffPanel";
import TransferReceipt from "./TransferReceipt";
import {
  AmountCell,
  CostCell,
  DescriptionCell,
  DestLocationCell,
  DirectionCell,
  ExpiryCell,
  LocationCell,
  LotCell,
  ProductCell,
  ProgressCell,
  QuantityCell,
  UomCell,
} from "./InventoryLineCells";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import {
  applyInventoryDocument,
  approveInventoryDocument,
  cancelInventoryDocument,
  confirmInventoryDocument,
  deleteInventoryDraft,
  revertInventoryDocument,
  rejectInventoryDocument,
  requestInventoryApproval,
  createInventoryDocument,
  fetchInventoryLocations,
  fetchStockLocations,
  fetchTransferAvailability,
  updateInventoryDocument,
} from "@/app/actions/inventory-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import StatusHistory from "@/components/ui/history/StatusHistory";
import { suggestDestLocation } from "@/lib/inventory/suggest";
import { modalConfirm, modalError, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  moneyText,
  VALUED_WAREHOUSE_USES,
  type IInventoryDocument,
  type InventoryOperations,
  type IInventoryLocation,
  type IInventoryProduct,
  type IInventoryWarehouse,
  type InventoryDocumentType,
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
} from "@/lib/inventory/interface";
import { inventoryDocumentHref, inventoryTabHref } from "@/lib/inventory/routes";
import {
  inventoryDocumentSchema,
  newLine,
  toInventoryDocumentInput,
  toInventoryDocumentValues,
  type InventoryDocumentSchemaInput,
  type InventoryDocumentSchemaType,
} from "@/schemas/inventory-document.schema";

type Values = InventoryDocumentSchemaInput;

/**
 * Alta y ficha de un documento de inventario. Ciclo: borrador (sin folio, se edita y se elimina) → confirmado o por
 * autorizar (recibe folio; se puede regresar a borrador) → aplicado (movimientos en el kardex, todo o nada).
 * Con folio y sin aplicar se cancela (conserva el folio). Aplicado o cancelado queda en solo lectura.
 */
export default function InventoryDocumentForm({
  document,
  type: newType = "initial",
  warehouses,
  canCreate,
  canUpdate,
  canCancel,
  can,
  captureCosts,
  myBranchIds,
  canCloseReceiptShortage = false,
}: {
  document?: IInventoryDocument;
  // Alta: carga inicial o consumo interno
  type?: InventoryDocumentType;
  warehouses: IInventoryWarehouse[];
  canCreate: boolean;
  canUpdate: boolean;
  canCancel: boolean;
  // Acciones de flujo (confirmar, aplicar, recibir...): sin ellas no se ve el botón
  can: InventoryOperations;
  // Costos restringidos (Usuarios › Permisos): no los captura
  captureCosts: boolean;
  // Sucursales del usuario (null = todas): entre sucursales, Surtió lo captura el origen y Recibió el destino
  myBranchIds: string[] | null;
  // En tránsito: la configuración permite cerrar lo que no llegó (el permiso se revisa con can.closeReceiptShortage)
  canCloseReceiptShortage?: boolean;
}) {
  const router = useRouter();
  const isCreate = !document;
  const isDraft = !document || document.status === "draft";
  const confirmed = document?.status === "confirmed";
  const pending = document?.status === "pending";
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
  const defaults = toInventoryDocumentValues(
    document,
    current ? { usesLocations: current.usesLocations, valued: VALUED_WAREHOUSE_USES.includes(current.type) } : null,
    type,
  );
  if (type === "transfer" && document) defaults.requiredDest = transferRule(document.warehouseId, document.destWarehouseId ?? "");
  const methods = useZodForm(inventoryDocumentSchema, { defaultValues: defaults });
  const showError = useActionError(methods.setError);
  // Ubicaciones cargadas y de qué almacén son (si el almacén cambia, las anteriores ya no aplican)
  const [loaded, setLoaded] = useState<{ warehouseId: string; list: IInventoryLocation[] }>({ warehouseId: "", list: [] });
  const products = useRef(new Map<string, IInventoryProduct>()).current;
  const [warehouseId, destWarehouseId, usesLocations, requiredDest, valued] = useWatch({
    control: methods.control,
    name: ["warehouseId", "destWarehouseId", "usesLocations", "requiredDest", "valued"],
  });
  // Envío y recepción parciales: lo pedido, lo enviado y lo recibido por renglón (de la ficha guardada)
  const progress = new Map(
    (document?.lines ?? [])
      .map((line) => {
        const shipped = line.shippedQuantity ?? null;
        const parts = [
          line.requestedQuantity != null ? `Pedido ${line.requestedQuantity}` : "",
          line.requestedQuantity != null || shipped != null ? `enviado ${shipped ?? line.quantity}` : "",
          shipped != null ? `recibido ${line.quantity}` : "",
        ].filter(Boolean);
        return [line.id, parts.join(" · ").replace(/^e/, "E")] as const;
      })
      .filter(([, text]) => text),
  );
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

  // Almacenistas (Surtió / Recibió): qué lleva el documento, de qué sucursal y si se captura ahora
  const [staff, setStaff] = useState<StaffValues>({ pickerId: "", receiverId: "" });
  const originBranch = document ? (warehouseOf(document.warehouseId)?.branchId ?? document.branchId) : null;
  const destBranch = document?.destWarehouseId ? (warehouseOf(document.destWarehouseId)?.branchId ?? null) : null;
  const interBranch = type === "transfer" && !!destBranch && destBranch !== originBranch;
  const onSide = (branchId: string | null) => !interBranch || !myBranchIds || (!!branchId && myBranchIds.includes(branchId));
  const status = document?.status;
  const pickerRole =
    document && type !== "initial"
      ? {
          branchId: originBranch,
          savedName: document.picker?.name ?? null,
          required: true,
          editable:
            onSide(originBranch) &&
            (type === "transfer" ? (status === "draft" || status === "confirmed") && can.apply : status === "pending" && !!document.canApprove),
        }
      : null;
  const receiverRole =
    document && (type === "initial" || interBranch)
      ? {
          branchId: type === "initial" ? originBranch : destBranch,
          savedName: document.receiver?.name ?? null,
          required: true,
          editable:
            type === "initial" ? (status === "draft" || status === "confirmed") && can.apply : status === "in_transit" && can.receive && onSide(destBranch),
        }
      : null;
  const staffInput = { pickerId: staff.pickerId || undefined, receiverId: staff.receiverId || undefined };
  // Diálogo de faltantes (traspaso sin existencia suficiente)
  const [shortage, setShortage] = useState<{ lines: ShortageLine[]; defaultChoice: "backorder" | "close"; canClose: boolean } | null>(null);

  const warehouseOptions = warehouses
    .filter((item) => item.type !== "transit" && (item.active || item.id === document?.warehouseId))
    .map((item) => ({ value: item.id, label: `${item.code} · ${item.name}`, hint: item.branchName ?? undefined }));

  // Ubicación destino sugerida para todos los renglones al elegir el almacén destino
  const suggestAllDest = async (destId: string, form: typeof methods) => {
    const lines = form.getValues("lines");
    const productIds = [...new Set(lines.map((line) => line.productId).filter(Boolean))];
    if (!productIds.length) return;
    const [locationsRes, stockRes] = await Promise.all([fetchInventoryLocations(destId), fetchStockLocations(destId, productIds)]);
    const destList = locationsRes.data ?? [];
    lines.forEach((line, index) => {
      if (!line.productId || form.getValues(`lines.${index}.destLocationId`)) return;
      const suggested = suggestDestLocation({
        productId: line.productId,
        lotName: line.lotName,
        fixedLocationId: line.productId ? products.get(line.productId)?.fixedLocations?.find((item) => item.warehouseId === destId)?.locationId : null,
        stock: stockRes.data ?? [],
        locations: destList,
        except: destId === form.getValues("warehouseId") ? line.locationId : null,
      });
      if (suggested) form.setValue(`lines.${index}.destLocationId`, suggested, { shouldDirty: true });
    });
  };

  const onSubmit = async (values: InventoryDocumentSchemaType) => {
    const input = toInventoryDocumentInput(values);
    const res = await withLoading(
      document ? updateInventoryDocument(document.id, input) : createInventoryDocument({ ...input, type }),
      "Guardando borrador...",
    );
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
    // Almacenista obligatorio: Surtió (traspaso) o Recibió (carga inicial)
    if (type === "transfer" && !staff.pickerId && !document.picker) return modalError("Elige quién surtió (Surtió, arriba).");
    if (type === "initial" && !staff.receiverId && !document.receiver) return modalError("Elige quién recibió (Recibió, arriba).");
    // Traspaso: si no alcanza la existencia, el diálogo de faltantes decide (backorder, cerrar o no enviar)
    if (type === "transfer") {
      const availability = await withLoading(fetchTransferAvailability(document.id), "Revisando existencia...");
      if (!availability.success) return modalError(availability.message);
      if (availability.dataExtra?.shortage) {
        setShortage({
          lines: availability.data ?? [],
          defaultChoice: availability.dataExtra.shortageDefault === "close" ? "close" : "backorder",
          canClose: !!availability.dataExtra.canCloseShortage && can.closeShortage,
        });
        return;
      }
    }
    const ok =
      type === "transfer"
        ? await modalConfirm(
            sameBranchTransfer
              ? `Salen ${document.lineCount} renglones de ${document.warehouseName} y entran a ${document.destWarehouseName} al costo promedio.`
              : `Salen ${document.lineCount} renglones de ${document.warehouseName} y quedan en tránsito hasta que ${document.destWarehouseName} los reciba.`,
            { title: sameBranchTransfer ? "¿Aplicar el traspaso?" : "¿Enviar el traspaso?", confirmText: sameBranchTransfer ? "Aplicar" : "Enviar" },
          )
        : await modalConfirm(
            `Se aplicarán ${document.lineCount} renglones en ${document.warehouseName}: entran al kardex. Un documento aplicado ya no se cambia.`,
            { title: "¿Aplicar la carga inicial?", confirmText: "Aplicar" },
          );
    if (!ok) return;
    const res = await withLoading(applyInventoryDocument(document.id, staffInput), "Aplicando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  // Envío parcial: con la opción elegida en el diálogo de faltantes
  const applyWithShortage = async (choice: ShortageChoice) => {
    if (!document) return;
    setShortage(null);
    const res = await withLoading(applyInventoryDocument(document.id, { ...staffInput, ...choice }), "Enviando lo disponible...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  // Carga inicial y traspaso: borrador → confirmado (recibe folio)
  const confirmDocument = async () => {
    if (!document) return;
    if (methods.formState.isDirty) return modalError("Guarda los cambios del borrador antes de confirmarlo.");
    const ok = await modalConfirm(
      document.folio
        ? `Conserva su folio ${document.folio} y ya no se edita; queda listo para ${type === "transfer" ? "aplicarse o enviarse" : "aplicarse"}.`
        : `Recibe su folio y ya no se edita; queda listo para ${type === "transfer" ? "aplicarse o enviarse" : "aplicarse"}. Si hay que corregirlo, se puede regresar a borrador.`,
      { title: `¿Confirmar ${entry ? "la" : "el"} ${typeLabel}?`, confirmText: "Confirmar" },
    );
    if (!ok) return;
    const res = await withLoading(confirmInventoryDocument(document.id), "Confirmando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  // Confirmado o por autorizar → borrador (conserva el folio)
  const revert = async () => {
    if (!document) return;
    const ok = await modalConfirm(
      pending
        ? "Se retira la solicitud de autorización y vuelve a borrador para corregirlo; conserva su folio."
        : "Vuelve a borrador para corregirlo; conserva su folio.",
      { title: pending ? "¿Retirar la solicitud?" : "¿Regresar a borrador?", confirmText: pending ? "Retirar" : "Regresar a borrador" },
    );
    if (!ok) return;
    const res = await withLoading(revertInventoryDocument(document.id), "Regresando a borrador...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  // Borrador sin folio: se elimina sin dejar rastro
  const remove = async () => {
    if (!document) return;
    const ok = await modalConfirm("Nunca tuvo folio: se elimina sin dejar rastro.", { title: "¿Eliminar el borrador?", confirmText: "Eliminar", danger: true });
    if (!ok) return;
    const res = await withLoading(deleteInventoryDraft(document.id), "Eliminando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.push(inventoryTabHref("documents"));
  };

  // Consumo interno: pedir autorización, autorizar (aplica) o rechazar (regresa a borrador)
  const requestApproval = async () => {
    if (!document) return;
    if (methods.formState.isDirty) return modalError("Guarda los cambios del borrador antes de pedir la autorización.");
    const ok = await modalConfirm(
      `${document.folio ? `Conserva su folio ${document.folio}` : "Recibe su folio"}. Lo revisa un autorizador de ajustes; mientras tanto ya no se edita.`,
      { title: "¿Pedir la autorización?", confirmText: "Pedir autorización" },
    );
    if (!ok) return;
    const res = await withLoading(requestInventoryApproval(document.id), "Enviando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const approve = async () => {
    if (!document) return;
    if (!staff.pickerId && !document.picker) return modalError("Elige quién surtió (Surtió, arriba).");
    const ok = await modalConfirm(`${document.lineCount} renglones en ${document.warehouseName}. Motivo: ${document.reason ?? "-"}`, {
      title: `¿Autorizar y aplicar el ${typeLabel}?`,
      confirmText: "Autorizar",
    });
    if (!ok) return;
    const res = await withLoading(approveInventoryDocument(document.id, staffInput), "Aplicando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const reject = async () => {
    if (!document) return;
    const reason = await modalPrompt("Regresa a borrador para que lo corrijan.", {
      title: `Rechazar el ${typeLabel}`,
      label: "Motivo del rechazo",
      minLength: 3,
      maxLength: 300,
      confirmText: "Rechazar",
    });
    if (!reason) return;
    const res = await withLoading(rejectInventoryDocument(document.id, reason), "Rechazando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const cancel = async () => {
    if (!document) return;
    const ok = await modalConfirm(`${document.folio} queda cancelado (conserva su folio) y ya no se puede aplicar.`, {
      title: "¿Cancelar el documento?",
      confirmText: "Cancelar documento",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(cancelInventoryDocument(document.id), "Cancelando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.push(inventoryTabHref("documents"));
  };

  const editable = isDraft && (isCreate ? canCreate : canUpdate);

  return (
    <>
      {document?.rejectionReason && isDraft && (
        <div role="alert" className="alert alert-warning alert-soft mb-3 text-sm">
          <Undo2 className="size-5" />
          <span>
            Rechazado por {document.rejectedByName ?? "un autorizador"}: {document.rejectionReason}. Corrígelo y vuelve a pedir la autorización, o cancélalo
            (conserva su folio).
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
      {shortage && (
        <ShortageDialog
          lines={shortage.lines}
          defaultChoice={shortage.defaultChoice}
          canClose={shortage.canClose}
          sending={sameBranchTransfer ? "Aplicar traspaso" : "Enviar"}
          onSubmit={applyWithShortage}
          onClose={() => setShortage(null)}
        />
      )}
      {/* Backorder: liga al traspaso original o a los pendientes que dejó */}
      {document && (document.backorderOf || !!document.backorders?.length) && (
        <div role="note" className="alert alert-warning alert-soft mb-3 text-sm">
          <span>
            {document.backorderOf && (
              <>
                {document.backorderStage === "receive" ? "No llegó al recibir" : "Pendiente de"}{" "}
                <Link href={inventoryDocumentHref(document.backorderOf.id)} className="link font-mono">
                  {document.backorderOf.folio}
                </Link>
                .{" "}
              </>
            )}
            {!!document.backorders?.length && (
              <>
                {document.backorders.map((item, index) => (
                  <span key={item.id}>
                    {index > 0 && " "}
                    {item.stage === "receive" ? "Lo que no llegó sigue en tránsito en " : "Lo que faltó quedó pendiente en "}
                    <Link href={inventoryDocumentHref(item.id)} className="link font-mono">
                      {item.folio}
                    </Link>
                    .
                  </span>
                ))}
              </>
            )}
          </span>
        </div>
      )}
      {document && status !== "cancelled" && <StaffPanel picker={pickerRole} receiver={receiverRole} values={staff} onChange={setStaff} />}
      {document?.status === "in_transit" && !onSide(destBranch) && (
        <div role="note" className="alert alert-info alert-soft mb-3 text-sm">
          <span>
            En tránsito hacia{" "}
            <strong>
              {document.destWarehouseCode} · {document.destWarehouseName}
            </strong>
            {document.destBranchName ? ` (${document.destBranchName})` : ""}. Lo recibe la sucursal destino.
          </span>
        </div>
      )}
      {/* La recepción la ve la sucursal destino (y quien tenga todas, como el dueño) */}
      {document?.status === "in_transit" && can.receive && onSide(destBranch) && (
        <TransferReceipt
          document={document}
          destUsesLocations={!!warehouseOf(document.destWarehouseId ?? "")?.usesLocations}
          receiverId={staff.receiverId || undefined}
          canCloseDifference={canCloseReceiptShortage && can.closeReceiptShortage}
        />
      )}
      {document && (isDraft || confirmed || pending) && (
        <div className="mb-3 flex flex-wrap justify-end gap-2">
          {isDraft && !document.folio && canCancel && (
            <button type="button" className="btn btn-outline btn-error btn-sm" onClick={remove}>
              <Trash2 className="size-4" />
              Eliminar
            </button>
          )}
          {document.folio && can.cancel && (
            <button type="button" className="btn btn-outline btn-error btn-sm" onClick={cancel}>
              <Ban className="size-4" />
              Cancelar
            </button>
          )}
          {(confirmed || pending) && can.revert && (
            <button type="button" className="btn btn-outline btn-sm" onClick={revert}>
              <Undo2 className="size-4" />
              {pending ? "Retirar solicitud" : "Regresar a borrador"}
            </button>
          )}
          {isDraft && can.confirm && (entry || type === "transfer") && (
            <button type="button" className="btn btn-primary btn-sm" onClick={confirmDocument}>
              <ClipboardCheck className="size-4" />
              Confirmar
            </button>
          )}
          {confirmed && can.apply && entry && (
            <button type="button" className="btn btn-primary btn-sm" onClick={apply}>
              <CheckCircle2 className="size-4" />
              Aplicar
            </button>
          )}
          {confirmed && can.apply && type === "transfer" && (
            <button type="button" className="btn btn-primary btn-sm" onClick={apply}>
              <ArrowRightLeft className="size-4" />
              {sameBranchTransfer ? "Aplicar traspaso" : "Enviar"}
            </button>
          )}
          {isDraft && can.confirm && !entry && type !== "transfer" && (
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
      <FormLayout
        fullHeight
        methods={methods}
        onSubmit={onSubmit}
        readMode={!isCreate}
        canEdit={editable}
        resetAfterSave={false}
        submitLabel="Guardar borrador"
      >
        <FormFields disabled={!editable}>
          <div className="flex flex-col gap-6">
            <FormGroup md={2} lg={3}>
              <FieldMany2one<Values>
                name="warehouseId"
                label="Almacén *"
                // Origen: solo almacenes de sus sucursales (el destino de un traspaso puede ser de cualquiera)
                options={warehouseOptions.filter(
                  (option) => !myBranchIds || option.value === document?.warehouseId || myBranchIds.includes(warehouseOf(option.value)?.branchId ?? ""),
                )}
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
                  // El mismo almacén aparece si controla ubicaciones: reacomodo entre ellas
                  options={warehouseOptions
                    .filter((option) => option.value !== warehouseId || !!warehouseOf(warehouseId)?.usesLocations)
                    // Recibe traspasos de: el destino debe aceptar al origen (vacío = de cualquiera)
                    .filter((option) => {
                      const accepts = warehouseOf(option.value)?.acceptsFromIds ?? [];
                      return option.value === warehouseId || !warehouseId || !accepts.length || accepts.includes(warehouseId);
                    })
                    .map((option) => (option.value === warehouseId ? { ...option, hint: "Reacomodo entre ubicaciones" } : option))}
                  placeholder="Elige el destino"
                  hint={
                    destWarehouseId
                      ? destWarehouseId === warehouseId
                        ? "Mismo almacén: reacomodo a otra ubicación, en un paso"
                        : sameBranchTransfer
                          ? "Misma sucursal: se aplica en un paso"
                          : "Otra sucursal: se envía y queda en tránsito hasta recibirlo"
                      : undefined
                  }
                  onChange={(value, form) => {
                    form.getValues("lines").forEach((_line, index) => form.setValue(`lines.${index}.destLocationId`, null, { shouldDirty: true }));
                    form.setValue("requiredDest", transferRule(form.getValues("warehouseId"), value ?? ""));
                    // Nuevo destino: sugiere la ubicación de cada renglón (fija → con existencia → Recepción)
                    if (value && warehouseOf(value)?.usesLocations) void suggestAllDest(value, form);
                  }}
                />
              )}
              <FieldDate<Values> name="date" label="Fecha *" />
              <FieldText<Values> name="notes" label="Notas" maxLength={500} />
              {!entry && (
                <div className="md:col-span-2 lg:col-span-3">
                  <FieldText<Values>
                    name="reason"
                    // Traspaso: opcional (no pide autorización); consumo interno y ajuste: obligatorio para pedir la autorización
                    label={type === "transfer" ? "Motivo" : "Motivo *"}
                    maxLength={300}
                    placeholder={
                      type === "adjustment"
                        ? "Ej. Diferencias del conteo de diciembre"
                        : type === "transfer"
                          ? "Ej. Surtir pedido de cliente en Chapala"
                          : "Ej. Material para demostración en planta"
                    }
                    hint={type === "transfer" ? undefined : "Lo ve quien autoriza"}
                  />
                </div>
              )}
            </FormGroup>

            <FieldOne2many<Values>
              name="lines"
              label="Renglones"
              variant="grid"
              columnsKey={`inventory-${type}-lines`}
              // Recepciones, devoluciones, surtidos y salidas: la partida de la orden o del pedido de origen
              lineNumber={(index) => document?.lines?.[index]?.orderLineNumber ?? index + 1}
              hint={
                entry
                  ? "Cantidades en la unidad base del producto. Lote y caducidad, o números de serie, según el producto."
                  : type === "adjustment"
                    ? "Sobrantes (entran al costo promedio o al que captures) y faltantes (salen al promedio), en la unidad base."
                    : "Lo que sale del almacén, en la unidad base. Sale al costo promedio; no puede quedar existencia negativa."
              }
              addLabel="Agregar renglón"
              emptyText="Sin renglones."
              max={2000}
              newRow={newLine}
              columns={[
                ...(type === "adjustment"
                  ? [{ key: "direction", label: "Tipo *", className: "w-32", render: (path: string) => <DirectionCell path={path} /> }]
                  : []),
                {
                  key: "product",
                  label: "SKU *",
                  className: "min-w-44",
                  render: (path: string) => <ProductCell path={path} products={products} locations={locations} destLocations={destLocations} />,
                },
                { key: "description", label: "Descripción", className: "min-w-56", optional: true, render: (path: string) => <DescriptionCell path={path} /> },
                ...(usesLocations
                  ? [
                      {
                        key: "location",
                        label: "Ubicación *",
                        className: "min-w-32",
                        render: (path: string) => <LocationCell path={path} locations={locations} />,
                      },
                    ]
                  : []),
                { key: "lot", label: "Lote", className: "min-w-28", optional: true, render: (path: string) => <LotCell path={path} /> },
                ...(entry || type === "adjustment"
                  ? [{ key: "expiry", label: "Caducidad", className: "min-w-36", optional: true, render: (path: string) => <ExpiryCell path={path} /> }]
                  : []),
                { key: "quantity", label: "Cantidad *", className: "w-28", render: (path: string) => <QuantityCell path={path} /> },
                { key: "uom", label: "Unidad", className: "w-20", optional: true, render: (path: string) => <UomCell path={path} /> },
                ...(type === "transfer" && destLocations.length > 0
                  ? [
                      {
                        key: "dest",
                        label: requiredDest ? "Destino *" : "Destino",
                        info: requiredDest ? undefined : "Entre sucursales se puede elegir al recibir",
                        className: "min-w-32",
                        render: (path: string) => <DestLocationCell path={path} products={products} destLocations={destLocations} />,
                      },
                    ]
                  : []),
                ...((entry || type === "adjustment") && captureCosts
                  ? [
                      {
                        key: "cost",
                        label: entry && valued ? "Costo unit. *" : "Costo unit.",
                        info: !valued
                          ? "Consignación de proveedor: solo informativo"
                          : entry
                            ? "MXN, sin impuestos; entra al costo promedio"
                            : "Sobrantes: vacío = entra al costo promedio vigente",
                        className: "w-32",
                        render: (path: string) => <CostCell path={path} />,
                      },
                      { key: "amount", label: "Importe", className: "w-32 text-right", optional: true, render: (path: string) => <AmountCell path={path} /> },
                    ]
                  : []),
                ...(progress.size
                  ? [
                      {
                        key: "progress",
                        label: "Pedido / enviado / recibido",
                        className: "min-w-44",
                        optional: true,
                        render: (path: string) => <ProgressCell text={progress.get(String(methods.getValues(`${path}.id` as "lines.0.id"))) ?? ""} />,
                      },
                    ]
                  : []),
              ]}
            />
            {/* Carga inicial: el costo capturado. Salidas y traspasos: el costo con el que se aplicaron (al promedio) */}
            {document && document.total !== null && (entry || document.status === "done" || document.status === "in_transit") && (
              <p className="text-base-content/70 text-right text-sm">
                {entry ? "Total de la carga" : type === "adjustment" ? "Efecto neto (sobrantes − faltantes)" : "Costo total"}: {moneyText(document.total)}
              </p>
            )}
            {document && <StatusHistory items={document.statusHistory ?? []} labels={DOCUMENT_STATUS_LABELS} />}
          </div>
        </FormFields>
      </FormLayout>
    </>
  );
}
