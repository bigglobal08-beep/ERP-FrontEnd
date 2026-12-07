import type { Many2oneOption } from "@/components/ui/form/FieldMany2one";

export type SatTax = "001" | "002" | "003";
export type TaxKind = "transfer" | "withholding";
export type TaxFactor = "Tasa" | "Cuota" | "Exento";

export const SAT_TAXES: { value: SatTax; label: string }[] = [
  { value: "002", label: "IVA (002)" },
  { value: "003", label: "IEPS (003)" },
  { value: "001", label: "ISR (001)" },
];
export const TAX_KINDS: { value: TaxKind; label: string }[] = [
  { value: "transfer", label: "Traslado" },
  { value: "withholding", label: "Retención" },
];
export const TAX_FACTORS: { value: TaxFactor; label: string }[] = [
  { value: "Tasa", label: "Tasa" },
  { value: "Cuota", label: "Cuota" },
  { value: "Exento", label: "Exento" },
];

// Impuesto tal como lo responde GET /tenant/taxes (inUse solo en el detalle)
export interface ITax {
  id: string;
  name: string;
  satTax: SatTax;
  kind: TaxKind;
  factorType: TaxFactor;
  // Tasa de 0 a 1 (0.16) o cuota en pesos; null si es exento
  rate: number | null;
  code: string | null;
  preloaded: boolean;
  active: boolean;
  inUse?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TaxInput = Pick<ITax, "name" | "satTax" | "kind" | "factorType" | "rate" | "active">;

export const satTaxLabel = (satTax: SatTax) => SAT_TAXES.find((item) => item.value === satTax)?.label ?? satTax;
export const taxKindLabel = (kind: TaxKind) => (kind === "withholding" ? "Retención" : "Traslado");

// "16%" | "$3.50 por unidad" | "Exento"
export function taxRateText(tax: Pick<ITax, "factorType" | "rate">) {
  if (tax.factorType === "Exento" || tax.rate === null) return "Exento";
  if (tax.factorType === "Cuota") return `${tax.rate.toLocaleString("es-MX", { style: "currency", currency: "MXN" })} por unidad`;
  return `${(tax.rate * 100).toLocaleString("es-MX", { maximumFractionDigits: 4 })}%`;
}

// Opciones de FieldMany2many: traslados y retenciones en grupos
export const taxOption = (tax: ITax): Many2oneOption => ({
  value: tax.id,
  label: `${tax.name}${tax.active ? "" : " (inactivo)"}`,
  hint: taxRateText(tax),
  group: tax.kind === "withholding" ? "Retenciones" : "Traslados",
});

/**
 * Precio con impuestos de referencia (traslados con tasa suman, retenciones con tasa restan; cuota por unidad).
 * El cálculo fiscal exacto del CFDI (redondeos por concepto) lo hace Facturación.
 */
export function priceWithTaxes(price: number, taxes: ITax[]) {
  return taxes.reduce((total, tax) => {
    if (tax.rate === null || tax.factorType === "Exento") return total;
    const amount = tax.factorType === "Cuota" ? tax.rate : price * tax.rate;
    return total + (tax.kind === "withholding" ? -amount : amount);
  }, price);
}
