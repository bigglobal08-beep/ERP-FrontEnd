"use client";

import { useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { fetchStockLocations, searchInventoryProducts } from "@/app/actions/inventory-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import { useFormEditing } from "@/components/ui/form/formEditing";
import FormDialog from "@/components/ui/modal/FormDialog";
import { moneyText, type IInventoryLocation, type IInventoryProduct } from "@/lib/inventory/interface";
import { destLocationOptions, suggestDestLocation, type IStockLocation } from "@/lib/inventory/suggest";
import { lineEntry, type InventoryDocumentSchemaInput } from "@/schemas/inventory-document.schema";

/**
 * Celdas de los renglones de un documento de inventario en la tabla tipo hoja de cálculo (FieldOne2many grid).
 * Cada celda lee del renglón (path = "lines.<i>") lo que necesita; las columnas las arma InventoryDocumentForm según
 * el tipo de documento.
 */
type Values = InventoryDocumentSchemaInput;
const field = (path: string, key: string) => `${path}.${key}` as "lines.0.productId";
const TRACKING_TEXT = { none: "", lot: "por lote", serial: "por serie" } as const;

/** Texto de solo lectura dentro de la celda. */
const CellText = ({ children, title, right }: { children: React.ReactNode; title?: string; right?: boolean }) => (
  <span className={`cell-text ${right ? "text-right tabular-nums" : ""}`} title={title}>
    {children}
  </span>
);
const Empty = () => <span className="text-base-content/40">-</span>;

export function useLineValue<T = unknown>(path: string, key: string): T {
  const { control } = useFormContext<Values>();
  return useWatch({ control, name: field(path, key) }) as T;
}

/** Ajuste: sobrante (entra) o faltante (sale). */
export function DirectionCell({ path }: { path: string }) {
  return (
    <FieldSelect<Values>
      name={field(path, "direction")}
      options={[
        { value: "in", label: "Sobrante" },
        { value: "out", label: "Faltante" },
      ]}
      placeholder="Tipo"
    />
  );
}

/**
 * Producto por SKU: busca por SKU, nombre o marca y al elegirlo muestra el SKU. Al cambiarlo limpia lote y series y
 * propone la ubicación fija del producto (origen y, en traspasos entre almacenes, destino).
 */
export function ProductCell({
  path,
  products,
  locations,
  destLocations,
}: {
  path: string;
  products: Map<string, IInventoryProduct>;
  locations: IInventoryLocation[];
  destLocations: IInventoryLocation[];
}) {
  const { control } = useFormContext<Values>();
  const productId = useLineValue<string>(path, "productId");
  const sku = useLineValue<string>(path, "productSku");
  const name = useLineValue<string>(path, "productName");
  const [usesLocations, isTransfer, warehouseId, destWarehouseId] = useWatch({
    control,
    name: ["usesLocations", "isTransfer", "warehouseId", "destWarehouseId"],
  }) as [boolean, boolean, string, string | null];

  const loadProducts = async (search: string) => {
    const res = await searchInventoryProducts(search);
    for (const product of res.data ?? []) products.set(product.id, product);
    return (res.data ?? []).map((product) => ({
      value: product.id,
      label: product.sku || product.name,
      hint: [product.sku ? product.name : "", product.uom, TRACKING_TEXT[product.tracking]].filter(Boolean).join(" · "),
    }));
  };

  return (
    <FieldMany2one<Values>
      name={field(path, "productId")}
      options={productId ? [{ value: productId, label: sku || name || productId }] : []}
      loadOptions={loadProducts}
      placeholder="SKU"
      emptySearchText="Escribe SKU, nombre o marca"
      onChange={(value, form) => {
        const product = value ? products.get(value) : undefined;
        const set = (key: string, next: unknown) => form.setValue(field(path, key), next as never, { shouldDirty: true });
        set("productLabel", product ? `${product.sku ? `${product.sku} · ` : ""}${product.name}` : "");
        set("productSku", product?.sku ?? "");
        set("productName", product?.name ?? "");
        set("tracking", product?.tracking ?? "none");
        set("expiryTracking", product?.expiryTracking ?? false);
        set("uom", product?.uom ?? null);
        set("decimals", product?.decimals ?? 0);
        set("lotName", "");
        set("expiryDate", null);
        set("serialsText", "");
        // La ubicación fija del producto (si está en la lista)
        const fixedIn = (id: string | null | undefined, list: IInventoryLocation[]) => {
          const fixed = product?.fixedLocations?.find((item) => item.warehouseId === id)?.locationId;
          return fixed && list.some((location) => location.id === fixed) ? fixed : null;
        };
        const origin = usesLocations ? fixedIn(warehouseId, locations) : null;
        if (origin) set("locationId", origin);
        // En un reacomodo (mismo almacén) la fija es el origen: el destino se elige
        const dest = isTransfer && destWarehouseId !== warehouseId ? fixedIn(destWarehouseId, destLocations) : null;
        if (dest) set("destLocationId", dest);
      }}
    />
  );
}

/** Descripción: el nombre del producto, sin editar. */
export function DescriptionCell({ path }: { path: string }) {
  const name = useLineValue<string>(path, "productName");
  return <CellText title={name}>{name || <Empty />}</CellText>;
}

/** Unidad base del producto. */
export function UomCell({ path }: { path: string }) {
  const uom = useLineValue<string | null>(path, "uom");
  return <CellText>{uom || <Empty />}</CellText>;
}

/** Ubicación de origen (almacenes que controlan ubicaciones). */
export function LocationCell({ path, locations }: { path: string; locations: IInventoryLocation[] }) {
  return (
    <FieldMany2one<Values>
      name={field(path, "locationId")}
      options={locations.map((location) => ({ value: location.id, label: location.fullCode, hint: location.name }))}
      placeholder="Ubicación"
    />
  );
}

/** Lote: solo en productos por lote. */
export function LotCell({ path }: { path: string }) {
  const tracking = useLineValue<string>(path, "tracking");
  if (tracking !== "lot") return <CellText>{<Empty />}</CellText>;
  return <FieldText<Values> name={field(path, "lotName")} maxLength={60} placeholder="Lote" />;
}

/** Caducidad: solo en entradas de productos por lote con caducidad. */
export function ExpiryCell({ path }: { path: string }) {
  const { control } = useFormContext<Values>();
  const tracking = useLineValue<string>(path, "tracking");
  const expiryTracking = useLineValue<boolean>(path, "expiryTracking");
  const direction = useLineValue<"in" | "out" | null>(path, "direction");
  const mode = useWatch({ control, name: "mode" });
  if (!(lineEntry(mode, direction) && tracking === "lot" && expiryTracking)) return <CellText>{<Empty />}</CellText>;
  return <FieldDate<Values> name={field(path, "expiryDate")} />;
}

/**
 * Cantidad: en productos por serie es el número de series y se capturan en un diálogo (botón con el conteo); en los
 * demás, el número en la unidad base.
 */
export function QuantityCell({ path }: { path: string }) {
  const { editing } = useFormEditing();
  const tracking = useLineValue<string>(path, "tracking");
  const serialsText = useLineValue<string>(path, "serialsText") ?? "";
  const direction = useLineValue<"in" | "out" | null>(path, "direction");
  const { control } = useFormContext<Values>();
  const mode = useWatch({ control, name: "mode" });
  const [open, setOpen] = useState(false);
  if (tracking !== "serial") return <FieldNumber<Values> name={field(path, "quantity")} widget="float" decimals={4} />;
  const count = serialsText.split(/[\n,;]+/).filter((serial) => serial.trim()).length;
  return (
    <>
      <button
        type="button"
        className="cell-text w-full cursor-pointer text-right tabular-nums hover:underline"
        onClick={() => setOpen(true)}
        title={editing ? "Capturar números de serie" : "Ver números de serie"}
      >
        {count} {count === 1 ? "serie" : "series"}
      </button>
      {open && (
        <FormDialog title="Números de serie" onClose={() => setOpen(false)}>
          <FieldTextarea<Values>
            name={field(path, "serialsText")}
            label="Números de serie *"
            rows={8}
            maxLength={60000}
            hint={`Uno por renglón (o separados por coma). Cada serie es una pieza${lineEntry(mode, direction) ? "" : " y debe estar en este almacén"}.`}
          />
          <div className="mt-3 flex justify-end">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>
              Listo
            </button>
          </div>
        </FormDialog>
      )}
    </>
  );
}

/** Traspaso: ubicación destino, con la sugerida (fija → donde ya hay existencia → Recepción). */
export function DestLocationCell({
  path,
  products,
  destLocations,
}: {
  path: string;
  products: Map<string, IInventoryProduct>;
  destLocations: IInventoryLocation[];
}) {
  const { control, getValues, setValue } = useFormContext<Values>();
  const productId = useLineValue<string>(path, "productId");
  const originLocationId = useLineValue<string | null>(path, "locationId");
  const [isTransfer, warehouseId, destWarehouseId] = useWatch({ control, name: ["isTransfer", "warehouseId", "destWarehouseId"] }) as [
    boolean,
    string,
    string | null,
  ];
  const [destStock, setDestStock] = useState<{ key: string; rows: IStockLocation[] }>({ key: "", rows: [] });
  const stockKey = `${destWarehouseId}:${productId}`;
  const stockRows = destStock.key === stockKey ? destStock.rows : [];
  const fixedDest = productId ? (products.get(productId)?.fixedLocations?.find((item) => item.warehouseId === destWarehouseId)?.locationId ?? null) : null;

  useEffect(() => {
    if (!isTransfer || !destWarehouseId || !productId || !destLocations.length) return;
    let alive = true;
    fetchStockLocations(destWarehouseId, [productId]).then((res) => {
      if (!alive) return;
      const rows = res.data ?? [];
      setDestStock({ key: `${destWarehouseId}:${productId}`, rows });
      if (!getValues(field(path, "destLocationId") as "lines.0.destLocationId")) {
        const suggested = suggestDestLocation({
          productId,
          lotName: getValues(field(path, "lotName") as "lines.0.lotName"),
          fixedLocationId: products.get(productId)?.fixedLocations?.find((item) => item.warehouseId === destWarehouseId)?.locationId,
          stock: rows,
          locations: destLocations,
          except: destWarehouseId === warehouseId ? getValues(field(path, "locationId") as "lines.0.locationId") : null,
        });
        if (suggested) setValue(field(path, "destLocationId") as "lines.0.destLocationId", suggested, { shouldDirty: true });
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTransfer, destWarehouseId, productId, destLocations.length]);

  return (
    <FieldMany2one<Values>
      name={field(path, "destLocationId")}
      options={destLocationOptions(
        destLocations.filter((location) => destWarehouseId !== warehouseId || location.id !== originLocationId),
        productId,
        stockRows,
        fixedDest,
      )}
      placeholder="Destino"
      allowClear
    />
  );
}

/** Costo unitario (entradas, si el usuario captura costos). */
export function CostCell({ path }: { path: string }) {
  const { control } = useFormContext<Values>();
  const mode = useWatch({ control, name: "mode" });
  const direction = useLineValue<"in" | "out" | null>(path, "direction");
  if (!lineEntry(mode, direction)) return <CellText>{<Empty />}</CellText>;
  return <FieldNumber<Values> name={field(path, "unitCost")} widget="monetary" currency="MXN" />;
}

/** Importe: cantidad × costo (lo capturado). */
export function AmountCell({ path }: { path: string }) {
  const tracking = useLineValue<string>(path, "tracking");
  const quantity = useLineValue<number | null>(path, "quantity");
  const serialsText = useLineValue<string>(path, "serialsText") ?? "";
  const unitCost = useLineValue<number | null>(path, "unitCost");
  const count = tracking === "serial" ? serialsText.split(/[\n,;]+/).filter((serial) => serial.trim()).length : Number(quantity ?? 0);
  return <CellText right>{unitCost === null || unitCost === undefined ? <Empty /> : moneyText(count * unitCost)}</CellText>;
}

/** Envío y recepción parciales de un traspaso: lo pedido, lo enviado y lo recibido (de la ficha guardada). */
export function ProgressCell({ text }: { text: string }) {
  return <CellText title={text}>{text || <Empty />}</CellText>;
}
