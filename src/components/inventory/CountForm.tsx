"use client";

import { Ban, ClipboardCheck, Plus, RefreshCw, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import toast from "react-hot-toast";
import { z } from "zod";
import { cancelCount, fetchInventoryLocations, finishCount, refreshCount, saveCount, searchInventoryProducts } from "@/app/actions/inventory-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { quantityText, type IInventoryCount, type IInventoryLocation, type IInventoryProduct } from "@/lib/inventory/interface";
import { inventoryDocumentHref, inventoryTabHref } from "@/lib/inventory/routes";

const lineSchema = z.object({
  id: z.string(),
  added: z.boolean(),
  productId: z.string().min(1, "Elige el producto"),
  productLabel: z.string(),
  tracking: z.enum(["none", "lot", "serial"]),
  expiryTracking: z.boolean(),
  uom: z.string().nullable(),
  locationId: z.string().nullable(),
  locationCode: z.string().nullable(),
  lotName: z.string(),
  expiryDate: z.string().nullable(),
  expected: z.number(),
  counted: z.number("Debe ser un número").min(0, "No puede ser negativo").nullable(),
  unitCost: z.number("Debe ser un número").min(0, "No puede ser negativo").nullable(),
});
const schema = z.object({ lines: z.array(lineSchema) });
type Values = z.input<typeof schema>;
type Line = Values["lines"][number];

const productLabel = (product: IInventoryProduct | null, id: string) => (product ? `${product.sku ? `${product.sku} · ` : ""}${product.name}` : id);

const toValues = (count: IInventoryCount): Values => ({
  lines: (count.lines ?? []).map((line) => ({
    id: line.id,
    added: line.added,
    productId: line.productId,
    productLabel: productLabel(line.product, line.productId),
    tracking: line.product?.tracking ?? "none",
    expiryTracking: line.product?.expiryTracking ?? false,
    uom: line.product?.uom ?? null,
    locationId: line.locationId,
    locationCode: line.locationCode,
    lotName: line.lotName ?? "",
    expiryDate: line.expiryDate,
    expected: line.expected,
    counted: line.counted,
    unitCost: line.unitCost,
  })),
});

const newLine = (): Line => ({
  id: "",
  added: true,
  productId: "",
  productLabel: "",
  tracking: "none",
  expiryTracking: false,
  uom: null,
  locationId: null,
  locationCode: null,
  lotName: "",
  expiryDate: null,
  expected: 0,
  counted: null,
  unitCost: null,
});

/** Celdas de un renglón agregado (lo que el sistema no tenía): producto, ubicación y lote o serie. */
function AddedCells({
  index,
  locations,
  usesLocations,
  products,
}: {
  index: number;
  locations: IInventoryLocation[];
  usesLocations: boolean;
  products: Map<string, IInventoryProduct>;
}) {
  const { control } = useFormContext<Values>();
  const line = useWatch({ control, name: `lines.${index}` });
  return (
    <>
      <td className="min-w-56">
        <FieldMany2one<Values>
          name={`lines.${index}.productId`}
          options={line.productId ? [{ value: line.productId, label: line.productLabel || line.productId }] : []}
          loadOptions={async (search) => {
            const res = await searchInventoryProducts(search);
            for (const product of res.data ?? []) products.set(product.id, product);
            return (res.data ?? []).map((product) => ({ value: product.id, label: productLabel(product, product.id), hint: product.uom ?? undefined }));
          }}
          placeholder="Busca el producto"
          onChange={(value, form) => {
            const product = value ? products.get(value) : undefined;
            form.setValue(`lines.${index}.productLabel`, productLabel(product ?? null, value ?? ""));
            form.setValue(`lines.${index}.tracking`, product?.tracking ?? "none");
            form.setValue(`lines.${index}.expiryTracking`, product?.expiryTracking ?? false);
            form.setValue(`lines.${index}.uom`, product?.uom ?? null);
          }}
        />
      </td>
      <td className="min-w-32">
        {usesLocations ? (
          <FieldMany2one<Values>
            name={`lines.${index}.locationId`}
            options={locations.map((location) => ({ value: location.id, label: location.fullCode, hint: location.name }))}
            placeholder="Ubicación"
          />
        ) : (
          "-"
        )}
      </td>
      <td className="min-w-36">
        {line.tracking !== "none" ? (
          <div className="flex flex-col gap-1">
            <FieldText<Values> name={`lines.${index}.lotName`} placeholder={line.tracking === "lot" ? "Lote" : "Serie"} maxLength={60} />
            {line.tracking === "lot" && line.expiryTracking && <FieldDate<Values> name={`lines.${index}.expiryDate`} />}
          </div>
        ) : (
          "-"
        )}
      </td>
    </>
  );
}

/**
 * Captura de un conteo: lo que dice el sistema (foto al iniciar) contra lo contado, más lo encontrado que el sistema
 * no tenía. Terminar genera el ajuste de las diferencias (por autorizar) o aplica la carga inicial.
 */
export default function CountForm({
  count,
  canUpdate,
  canCancel,
  canFinish,
  captureCosts,
}: {
  count: IInventoryCount;
  canUpdate: boolean;
  canCancel: boolean;
  canFinish: boolean;
  // Costos restringidos (Usuarios › Permisos): sin columna de costo; lo encontrado entra al promedio
  captureCosts: boolean;
}) {
  const router = useRouter();
  const counting = count.status === "counting";
  const editable = counting && canUpdate;
  const methods = useZodForm(schema, { defaultValues: toValues(count) });
  const showError = useActionError(methods.setError);
  const { fields, append, remove } = useFieldArray({ control: methods.control, name: "lines", keyName: "_key" });
  const lines = useWatch({ control: methods.control, name: "lines" });
  const [filter, setFilter] = useState<"all" | "pending" | "differences">("all");
  const [search, setSearch] = useState("");
  // Productos vistos en la búsqueda (para su trazabilidad y unidad al elegirlos)
  const [products] = useState(() => new Map<string, IInventoryProduct>());
  const [locations, setLocations] = useState<IInventoryLocation[]>([]);
  const initial = count.purpose === "initial";

  useEffect(() => {
    if (!count.usesLocations || !editable) return;
    let alive = true;
    fetchInventoryLocations(count.warehouseId).then((res) => alive && setLocations(res.data ?? []));
    return () => {
      alive = false;
    };
  }, [count.usesLocations, count.warehouseId, editable]);

  const visible = useMemo(() => {
    const text = search.trim().toLowerCase();
    return fields
      .map((field, index) => ({ field, index, line: lines?.[index] }))
      .filter(({ line }) => {
        if (!line) return false;
        if (filter === "pending" && line.counted !== null) return false;
        if (filter === "differences" && (line.counted === null || line.counted === line.expected)) return false;
        return !text || `${line.productLabel} ${line.locationCode ?? ""} ${line.lotName}`.toLowerCase().includes(text);
      });
  }, [fields, lines, filter, search]);

  const toInput = (values: z.output<typeof schema>) =>
    values.lines.map((line) => ({
      ...(line.id ? { id: line.id } : {}),
      productId: line.productId,
      locationId: line.locationId,
      lotName: line.lotName || null,
      expiryDate: line.expiryDate,
      counted: line.counted,
      unitCost: line.unitCost,
    }));

  const onSubmit = async (values: z.output<typeof schema>) => {
    const res = await withLoading(saveCount(count.id, toInput(values)), "Guardando conteo...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    toast.success(res.message);
    router.refresh();
  };

  const finish = async () => {
    if (methods.formState.isDirty) return modalError("Guarda lo contado antes de terminar.");
    const pending = (lines ?? []).filter((line) => line.counted === null).length;
    let zeroUncounted = false;
    if (pending) {
      zeroUncounted = await modalConfirm(`Hay ${pending} renglones sin contar. Si terminas, cuentan como cero (faltantes).`, {
        title: "¿Terminar con renglones sin contar?",
        confirmText: "Sí, cuentan como cero",
      });
      if (!zeroUncounted) return;
    } else {
      const ok = await modalConfirm(
        initial ? "Lo contado entra como carga inicial del almacén y se aplica." : "Las diferencias generan un ajuste que espera autorización.",
        { title: "¿Terminar el conteo?", confirmText: "Terminar" },
      );
      if (!ok) return;
    }
    const res = await withLoading(finishCount(count.id, zeroUncounted), "Terminando conteo...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  // Lo que se movió en el almacén mientras se contaba: actualiza la columna Sistema (lo contado se respeta)
  const refresh = async () => {
    if (methods.formState.isDirty) return modalError("Guarda lo contado antes de actualizar las cantidades del sistema.");
    const ok = await modalConfirm(
      "Se vuelven a leer las existencias del almacén: la columna Sistema toma lo que hay ahora (entradas, salidas o traspasos de mientras se contaba) y se agrega lo que llegó. Lo contado no cambia.",
      { title: "¿Actualizar cantidades del sistema?", confirmText: "Actualizar" },
    );
    if (!ok) return;
    const res = await withLoading(refreshCount(count.id), "Actualizando cantidades...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  const cancel = async () => {
    const ok = await modalConfirm("Lo capturado se pierde y no genera ajuste.", {
      title: "¿Cancelar el conteo?",
      confirmText: "Cancelar conteo",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(cancelCount(count.id), "Cancelando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.push(inventoryTabHref("counts"));
  };

  const countedTotal = (lines ?? []).filter((line) => line.counted !== null).length;
  const differences = (lines ?? []).filter((line) => line.counted !== null && line.counted !== line.expected).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-base-content/70 text-sm">
          {count.warehouseCode} · {count.warehouseName} · {count.date} · Contados {countedTotal} de {(lines ?? []).length} · {differences} diferencias
          {count.resultDocumentId && (
            <>
              {" · "}
              <Link href={inventoryDocumentHref(count.resultDocumentId)} className="link">
                {initial ? "Ver carga inicial" : "Ver ajuste"}
              </Link>
            </>
          )}
        </p>
        {counting && (
          <div className="flex gap-2">
            {canUpdate && !initial && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={refresh}
                title="Vuelve a leer lo que dice el sistema; lo contado no cambia"
              >
                <RefreshCw className="size-4" />
                Actualizar cantidades
              </button>
            )}
            {canCancel && (
              <button type="button" className="btn btn-outline btn-error btn-sm" onClick={cancel}>
                <Ban className="size-4" />
                Cancelar
              </button>
            )}
            {canFinish && (
              <button type="button" className="btn btn-primary btn-sm" onClick={finish}>
                <ClipboardCheck className="size-4" />
                Terminar conteo
              </button>
            )}
          </div>
        )}
      </div>
      {/* Contando: abre listo para capturar (sin Editar); terminado, cancelado o sin permiso: solo lectura */}
      <FormLayout
        lockBranch fullHeight methods={methods} onSubmit={onSubmit} readMode={!editable} canEdit={editable} submitLabel="Guardar conteo" guardUnsaved={editable}>
        <FormFields disabled={!editable}>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <input
              type="search"
              className="input input-sm max-w-xs"
              placeholder="Buscar producto, ubicación o lote..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
              aria-label="Buscar en el conteo"
            />
            <select
              className="select select-sm w-auto"
              value={filter}
              onChange={(event) => setFilter(event.target.value as typeof filter)}
              aria-label="Mostrar"
            >
              <option value="all">Todos</option>
              <option value="pending">Sin contar</option>
              <option value="differences">Con diferencia</option>
            </select>
          </div>
          <div className="border-base-300 rounded-box overflow-x-auto border md:overflow-visible">
            <table className="one2many-grid table table-sm">
              <thead>
                <tr>
                  <th className="w-10 text-right">#</th>
                  <th>Producto</th>
                  <th>Ubicación</th>
                  <th>Lote / serie</th>
                  <th className="text-right">Sistema</th>
                  <th className="w-32">Contado</th>
                  <th className="text-right">Diferencia</th>
                  {captureCosts && <th className="w-32">{initial ? "Costo *" : "Costo (sobrante)"}</th>}
                  {editable && <th className="w-10" />}
                </tr>
              </thead>
              <tbody>
                {!visible.length && (
                  <tr>
                    <td colSpan={9} className="text-base-content/50 py-4 text-center text-sm">
                      {fields.length ? "Nada coincide con el filtro." : "El sistema no tiene existencias aquí: agrega lo que encuentres."}
                    </td>
                  </tr>
                )}
                {visible.map(({ field, index, line }) => {
                  const difference = line!.counted === null ? null : line!.counted - line!.expected;
                  return (
                    <tr key={field._key}>
                      <td className="text-base-content/60 text-right tabular-nums">{index + 1}</td>
                      {line!.added && editable ? (
                        <AddedCells index={index} locations={locations} usesLocations={count.usesLocations} products={products} />
                      ) : (
                        <>
                          <td>
                            {line!.productLabel}
                            {line!.added && <span className="badge badge-ghost badge-xs ml-1">Encontrado</span>}
                          </td>
                          <td className="font-mono text-xs">{line!.locationCode ?? "-"}</td>
                          <td className="text-xs">{line!.lotName || "-"}</td>
                        </>
                      )}
                      <td className="text-right tabular-nums">
                        {quantityText(line!.expected, 4)} {line!.uom ?? ""}
                      </td>
                      <td>
                        <FieldNumber<Values> name={`lines.${index}.counted`} widget="float" decimals={4} />
                      </td>
                      <td className={`text-right tabular-nums ${difference ? (difference > 0 ? "text-success" : "text-error") : ""}`}>
                        {difference === null ? "" : `${difference > 0 ? "+" : ""}${quantityText(difference, 4)}`}
                      </td>
                      {captureCosts && (
                        <td>
                          {(initial || (difference ?? 0) > 0) && <FieldNumber<Values> name={`lines.${index}.unitCost`} widget="monetary" currency="MXN" />}
                        </td>
                      )}
                      {editable && (
                        <td className="text-center">
                          {line!.added && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs btn-square text-error"
                              aria-label="Quitar renglón"
                              onClick={() => remove(index)}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {editable && (
            <button type="button" className="btn btn-outline btn-sm mt-2" onClick={() => append(newLine())}>
              <Plus className="size-4" />
              Agregar lo encontrado
            </button>
          )}
          <p className="text-base-content/60 mt-2 text-xs">
            {initial
              ? "Lo contado entra como carga inicial con su costo (obligatorio en almacenes cuya mercancía es nuestra)."
              : captureCosts
                ? "Costo de un sobrante: vacío = entra al costo promedio vigente. Las diferencias se calculan contra la foto del sistema al iniciar."
                : "Lo encontrado de más entra al costo promedio vigente. Las diferencias se calculan contra la foto del sistema al iniciar."}
          </p>
        </FormFields>
      </FormLayout>
    </>
  );
}
