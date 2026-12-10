"use client";

import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import { fetchInventoryLocations, fetchInventoryWarehouses } from "@/app/actions/inventory-actions";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import type { IInventoryLocation, IInventoryWarehouse } from "@/lib/inventory/interface";
import type { ProductSchemaType } from "@/schemas/product.schema";

type Values = ProductSchemaType;

// Ubicaciones por almacén, compartidas entre renglones (se piden una vez por almacén)
const locationsCache = new Map<string, Promise<IInventoryLocation[]>>();
const locationsOf = (warehouseId: string) => {
  if (!locationsCache.has(warehouseId)) locationsCache.set(warehouseId, fetchInventoryLocations(warehouseId).then((res) => (res.data ?? []).filter((item) => !item.system)));
  return locationsCache.get(warehouseId)!;
};

/** Celda de ubicación: sus opciones dependen del almacén del renglón. */
function LocationCell({ path }: { path: string }) {
  const warehouseId = useWatch<Values>({ name: `${path}.warehouseId` as "fixedLocations.0.warehouseId" }) as string;
  const [loaded, setLoaded] = useState<{ warehouseId: string; list: IInventoryLocation[] }>({ warehouseId: "", list: [] });
  const list = loaded.warehouseId === warehouseId ? loaded.list : [];

  useEffect(() => {
    if (!warehouseId) return;
    let alive = true;
    locationsOf(warehouseId).then((items) => alive && setLoaded({ warehouseId, list: items }));
    return () => {
      alive = false;
    };
  }, [warehouseId]);

  return (
    <FieldMany2one<Values>
      name={`${path}.locationId` as "fixedLocations.0.locationId"}
      options={list.map((location) => ({ value: location.id, label: location.fullCode, hint: location.name }))}
      placeholder={warehouseId ? "Elige la ubicación" : "Primero el almacén"}
    />
  );
}

/**
 * Ubicación fija del producto por almacén (solo almacenes que controlan ubicaciones). Se propone al capturar
 * documentos de inventario y al recibir traspasos. Requiere permiso de Inventario para listar almacenes.
 */
export default function ProductFixedLocations() {
  const [warehouses, setWarehouses] = useState<IInventoryWarehouse[] | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchInventoryWarehouses().then((res) => {
      if (!alive) return;
      if (!res.success) setDenied(true);
      setWarehouses((res.data ?? []).filter((warehouse) => warehouse.usesLocations && warehouse.active));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (denied) return <p className="text-base-content/60 text-sm">Para ver o cambiar las ubicaciones fijas necesitas permiso de Inventario.</p>;
  if (warehouses && !warehouses.length) return <p className="text-base-content/60 text-sm">Ningún almacén controla ubicaciones.</p>;

  return (
    <FieldOne2many<Values>
      name="fixedLocations"
      addLabel="Agregar ubicación fija"
      emptyText="Sin ubicación fija: se elige al capturar."
      max={50}
      newRow={() => ({ warehouseId: "", locationId: "" })}
      columns={[
        {
          key: "warehouseId",
          label: "Almacén",
          render: (path) => (
            <FieldMany2one<Values>
              name={`${path}.warehouseId` as "fixedLocations.0.warehouseId"}
              options={(warehouses ?? []).map((warehouse) => ({ value: warehouse.id, label: `${warehouse.code} · ${warehouse.name}`, hint: warehouse.branchName ?? undefined }))}
              placeholder="Elige el almacén"
              onChange={(_value, form) => form.setValue(`${path}.locationId` as "fixedLocations.0.locationId", "", { shouldDirty: true })}
            />
          ),
        },
        { key: "locationId", label: "Ubicación", render: (path) => <LocationCell path={path} /> },
      ]}
    />
  );
}
