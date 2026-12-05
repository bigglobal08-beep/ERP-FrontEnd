"use client";

import { Calculator } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import { useFormEditing } from "@/components/ui/form/formEditing";
import { uomCategoryLabel, type IUom } from "@/lib/uoms/interface";
import type { ProductSchemaType } from "@/schemas/product.schema";

type Values = ProductSchemaType;

const number = (value: number) => value.toLocaleString("es-MX", { maximumFractionDigits: 6 });

const toOption = (uom: IUom): Many2oneOption => ({
  value: uom.id,
  label: uom.name,
  hint: uom.abbreviation,
  group: uomCategoryLabel(uom.category),
});

/**
 * Pestaña "Unidades" del producto: unidad base, de compra y de venta por defecto, y sus empaques.
 * Las reglas son las del back (product-uoms.ts): compra y venta pueden ser la base, otra de su misma
 * categoría con factor o un empaque marcado para compras/ventas.
 */
export default function ProductUomsTab({ uoms }: { uoms: IUom[] }) {
  const [baseUomId, purchaseUomId, saleUomId, packagings] = useWatch<Values, ["baseUomId", "purchaseUomId", "saleUomId", "packagings"]>({
    name: ["baseUomId", "purchaseUomId", "saleUomId", "packagings"],
  });
  const byId = new Map(uoms.map((uom) => [uom.id, uom]));
  const base = byId.get(baseUomId);
  const baseAbbr = base?.abbreviation ?? "unidades base";

  // Se ofrecen las activas, más la que ya tenga el campo aunque esté inactiva
  const visible = (uom: IUom, current?: string) => uom.active || uom.id === current;

  const baseOptions = uoms.filter((uom) => uom.category !== "packaging" && visible(uom, baseUomId)).map(toOption);

  const convertible = base
    ? uoms.filter(
        (uom) => uom.id !== base.id && uom.category === base.category && uom.factor !== null && base.factor !== null && uom.active,
      )
    : [];

  const unitOptions = (kind: "purchase" | "sale", current: string): Many2oneOption[] => {
    const packagingOptions = (packagings ?? [])
      .filter((row) => row.uomId && row[kind] && row.active)
      .map((row) => {
        const uom = byId.get(row.uomId);
        return {
          value: row.uomId,
          label: uom?.name ?? "Empaque",
          hint: row.quantity ? `${number(row.quantity)} ${baseAbbr}` : uom?.abbreviation,
          group: "Empaques del producto",
        };
      });
    const options = [...(base ? [{ ...toOption(base), group: "Unidad base" }] : []), ...convertible.map(toOption), ...packagingOptions];
    // La actual se sigue mostrando aunque ya no sea válida: el back avisará al guardar
    const missing = current && !options.some((option) => option.value === current) ? byId.get(current) : undefined;
    return missing ? [...options, toOption(missing)] : options;
  };

  // Empaques: cualquier unidad activa menos la base; primero las de categoría Empaque
  const packagingOptions = [...uoms]
    .filter((uom) => uom.id !== baseUomId && (uom.active || (packagings ?? []).some((row) => row.uomId === uom.id)))
    .sort((a, b) => Number(b.category === "packaging") - Number(a.category === "packaging"))
    .map(toOption);

  const decimals = base?.decimals ?? 0;

  // Volumen a partir de largo × ancho × alto (cm³ -> m³)
  const { editing } = useFormEditing();
  const { setValue } = useFormContext<Values>();
  const [length, width, height] = useWatch<Values, ["length", "width", "height"]>({ name: ["length", "width", "height"] });
  const computedVolume = length && width && height ? Math.round(((length * width * height) / 1_000_000) * 1e6) / 1e6 : null;

  return (
    <div className="flex flex-col gap-4">
      <FormGroup md={3}>
        <FieldMany2one<Values>
          name="baseUomId"
          label="Unidad base *"
          options={baseOptions}
          hint="En ella se llevan inventario y costo"
          // Al cambiar la base, compra y venta regresan a la base (igual que el back)
          onChange={(value, form) => {
            form.setValue("purchaseUomId", value ?? "", { shouldDirty: true });
            form.setValue("saleUomId", value ?? "", { shouldDirty: true });
          }}
        />
        <FieldMany2one<Values> name="purchaseUomId" label="Unidad de compra *" options={unitOptions("purchase", purchaseUomId)} />
        <FieldMany2one<Values> name="saleUomId" label="Unidad de venta *" options={unitOptions("sale", saleUomId)} />
      </FormGroup>

      <FormGroup
        title="Peso y medidas"
        description={`De una unidad base${base ? ` (1 ${base.abbreviation})` : ""}: se usan para envíos y para acomodar el almacén.`}
        md={5}
      >
        <FieldNumber<Values> name="weight" label="Peso (kg)" widget="float" decimals={3} />
        <FieldNumber<Values> name="volume" label="Volumen (m³)" widget="float" decimals={6} />
        <FieldNumber<Values> name="length" label="Largo (cm)" widget="float" decimals={1} />
        <FieldNumber<Values> name="width" label="Ancho (cm)" widget="float" decimals={1} />
        <FieldNumber<Values> name="height" label="Alto (cm)" widget="float" decimals={1} />
      </FormGroup>
      {editing && computedVolume !== null && (
        <button
          type="button"
          className="btn btn-ghost btn-xs self-start"
          onClick={() => setValue("volume", computedVolume, { shouldDirty: true, shouldValidate: true })}
        >
          <Calculator className="size-3" /> Calcular volumen con las medidas ({computedVolume.toLocaleString("es-MX", { maximumFractionDigits: 6 })} m³)
        </button>
      )}

      <FieldOne2many<Values>
        name="packagings"
        label="Empaques"
        hint={`Contenido en ${base ? base.name.toLowerCase() : "unidades base"} (${baseAbbr}). Ej. Caja = 25 ${baseAbbr}. Un empaque puede usarse como unidad de compra o de venta.`}
        addLabel="Agregar empaque"
        emptyText="Sin empaques: se compra y se vende en la unidad base o en otra de su categoría."
        max={20}
        newRow={() => ({ id: "", uomId: "", quantity: null, barcode: "", purchase: true, sale: true, active: true })}
        columns={[
          {
            key: "uomId",
            label: "Unidad",
            className: "min-w-48",
            render: (path) => <FieldMany2one<Values> name={`${path}.uomId` as "packagings.0.uomId"} options={packagingOptions} />,
          },
          {
            key: "quantity",
            label: `Contenido (${baseAbbr})`,
            className: "min-w-32",
            render: (path) =>
              decimals > 0 ? (
                <FieldNumber<Values> name={`${path}.quantity` as "packagings.0.quantity"} widget="float" decimals={decimals} />
              ) : (
                <FieldNumber<Values> name={`${path}.quantity` as "packagings.0.quantity"} widget="integer" />
              ),
          },
          {
            key: "barcode",
            label: "Código de barras",
            className: "min-w-40",
            render: (path) => <FieldText<Values> name={`${path}.barcode` as "packagings.0.barcode"} maxLength={60} />,
          },
          {
            key: "flags",
            label: "Uso",
            className: "min-w-32",
            render: (path) => (
              <div className="flex flex-col gap-1 pt-2">
                <FieldBoolean<Values> name={`${path}.purchase` as "packagings.0.purchase"} label="Compras" />
                <FieldBoolean<Values> name={`${path}.sale` as "packagings.0.sale"} label="Ventas" />
                <FieldBoolean<Values> name={`${path}.active` as "packagings.0.active"} label="Activo" />
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
