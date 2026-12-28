"use client";

import { useWatch } from "react-hook-form";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import { priceWithTaxes, type ITax } from "@/lib/taxes/interface";
import type { IUom } from "@/lib/uoms/interface";
import type { ProductSchemaType } from "@/schemas/product.schema";

type Values = ProductSchemaType;

/**
 * Pestaña "Precios de venta": renglones de pricelist dentro del producto (nombre, cantidad mínima y precio fijo).
 * Los precios van sin IVA; los impuestos de compra y venta se definen con el módulo de Facturación.
 */
const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export default function ProductPricesTab({ uoms, taxes, showWithTaxes = true }: { uoms: IUom[]; taxes: ITax[]; /** false si el usuario no ve los impuestos: no se calcula. */ showWithTaxes?: boolean }) {
  const [baseUomId, pricelist, saleTaxIds] = useWatch<Values, ["baseUomId", "pricelist", "saleTaxIds"]>({
    name: ["baseUomId", "pricelist", "saleTaxIds"],
  });
  // Precio con los impuestos de venta del producto (de referencia; el CFDI lo calcula Facturación)
  const saleTaxes = taxes.filter((tax) => (saleTaxIds ?? []).includes(tax.id));
  const withTaxes = (index: number) => {
    const price = pricelist?.[index]?.fixedPrice;
    if (typeof price !== "number") return "-";
    const currency = pricelist?.[index]?.currency ?? "MXN";
    return `${money.format(priceWithTaxes(price, saleTaxes))}${currency === "MXN" ? "" : ` ${currency}`}`;
  };
  const base = uoms.find((uom) => uom.id === baseUomId);
  const baseAbbr = base?.abbreviation ?? "unidades base";
  const decimals = base?.decimals ?? 0;

  return (
    <FieldOne2many<Values>
      name="pricelist"
      label="Precios de venta"
      hint={`${showWithTaxes ? `Con impuestos: ${saleTaxes.length ? saleTaxes.map((tax) => tax.name).join(", ") : "sin impuestos de venta"} (pestaña Contabilidad), solo de referencia. ` : ""}Precio fijo por ${base ? base.name.toLowerCase() : "unidad base"} (${baseAbbr}), sin IVA. La cantidad mínima dice desde cuántas ${baseAbbr} aplica: 0 = desde la primera.`}
      addLabel="Agregar precio"
      emptyText="Sin precios de venta."
      max={50}
      newRow={() => ({ id: "", name: "", fixedPrice: null, minQty: 0, currency: "MXN" as const })}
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
          label: "Precio fijo",
          className: "min-w-36",
          render: (path) => <FieldNumber<Values> name={`${path}.fixedPrice` as "pricelist.0.fixedPrice"} widget="monetary" currency="MXN" />,
        },
        {
          key: "currency",
          label: "Moneda",
          className: "min-w-28",
          render: (path) => (
            <FieldSelect<Values>
              name={`${path}.currency` as "pricelist.0.currency"}
              options={[
                { value: "MXN", label: "MXN" },
                { value: "USD", label: "USD" },
              ]}
            />
          ),
        },
        ...(showWithTaxes
          ? [
              {
                key: "withTaxes",
                label: "Con impuestos",
                className: "min-w-32 text-right",
                render: (_path: string, index: number) => (
                  <p className="pt-3 font-semibold whitespace-nowrap" title={saleTaxes.map((tax) => tax.name).join(", ") || "Sin impuestos de venta"}>
                    {withTaxes(index)}
                  </p>
                ),
              },
            ]
          : []),
      ]}
    />
  );
}
