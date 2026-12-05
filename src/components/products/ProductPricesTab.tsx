"use client";

import { useWatch } from "react-hook-form";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldText from "@/components/ui/form/FieldText";
import type { IUom } from "@/lib/uoms/interface";
import type { ProductSchemaType } from "@/schemas/product.schema";

type Values = ProductSchemaType;

/**
 * Pestaña "Precios de venta": renglones de pricelist dentro del producto (nombre, cantidad mínima y precio fijo).
 * Los precios van sin IVA; los impuestos de compra y venta se definen con el módulo de Facturación.
 */
export default function ProductPricesTab({ uoms }: { uoms: IUom[] }) {
  const baseUomId = useWatch<Values, "baseUomId">({ name: "baseUomId" });
  const base = uoms.find((uom) => uom.id === baseUomId);
  const baseAbbr = base?.abbreviation ?? "unidades base";
  const decimals = base?.decimals ?? 0;

  return (
    <FieldOne2many<Values>
      name="pricelist"
      label="Precios de venta"
      hint={`Precio fijo por ${base ? base.name.toLowerCase() : "unidad base"} (${baseAbbr}), sin IVA. La cantidad mínima dice desde cuántas ${baseAbbr} aplica: 0 = desde la primera.`}
      addLabel="Agregar precio"
      emptyText="Sin precios de venta."
      max={50}
      newRow={() => ({ id: "", name: "", fixedPrice: null, minQty: 0 })}
      columns={[
        {
          key: "name",
          label: "Nombre",
          className: "min-w-48",
          render: (path) => <FieldText<Values> name={`${path}.name` as "pricelist.0.name"} maxLength={60} placeholder="Ej. Público, Mayoreo" />,
        },
        {
          key: "minQty",
          label: `Cantidad mínima (${baseAbbr})`,
          className: "min-w-36",
          render: (path) =>
            decimals > 0 ? (
              <FieldNumber<Values> name={`${path}.minQty` as "pricelist.0.minQty"} widget="float" decimals={decimals} />
            ) : (
              <FieldNumber<Values> name={`${path}.minQty` as "pricelist.0.minQty"} widget="integer" />
            ),
        },
        {
          key: "fixedPrice",
          label: "Precio fijo (MXN)",
          className: "min-w-36",
          render: (path) => <FieldNumber<Values> name={`${path}.fixedPrice` as "pricelist.0.fixedPrice"} widget="monetary" currency="MXN" />,
        },
      ]}
    />
  );
}
