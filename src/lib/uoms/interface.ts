export type UomCategory = "unit" | "weight" | "length" | "volume" | "time" | "packaging";

export const UOM_CATEGORIES: { value: UomCategory; label: string }[] = [
  { value: "unit", label: "Unidad" },
  { value: "weight", label: "Peso" },
  { value: "length", label: "Longitud" },
  { value: "volume", label: "Volumen" },
  { value: "time", label: "Tiempo" },
  { value: "packaging", label: "Empaque" },
];

export const uomCategoryLabel = (category: UomCategory) =>
  UOM_CATEGORIES.find((item) => item.value === category)?.label ?? category;

// Unidad de medida tal como la responde GET /tenant/uoms (inUse solo en el detalle)
export interface IUom {
  id: string;
  name: string;
  abbreviation: string;
  category: UomCategory;
  // Cuánto vale en la referencia de su categoría; null = sin conversión (empaques y "Servicio")
  factor: number | null;
  isReference: boolean;
  satUnitKey: string;
  decimals: number;
  preloaded: boolean;
  active: boolean;
  inUse?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type UomInput = Pick<IUom, "name" | "abbreviation" | "category" | "factor" | "satUnitKey" | "decimals" | "active">;

// Unidad de referencia de cada categoría (para mostrar equivalencias)
export type UomReferences = Partial<Record<UomCategory, Pick<IUom, "name" | "abbreviation">>>;

export const uomReferences = (uoms: IUom[]): UomReferences =>
  Object.fromEntries(uoms.filter((uom) => uom.isReference).map((uom) => [uom.category, uom]));

const number = (value: number) => value.toLocaleString("es-MX", { maximumFractionDigits: 6 });

// "1 g = 0.001 kg" | "Referencia" | "Se define en cada producto" | "Sin conversión"
export function uomEquivalence(uom: Pick<IUom, "abbreviation" | "category" | "factor" | "isReference">, references: UomReferences) {
  if (uom.isReference) return "Referencia de su categoría";
  if (uom.category === "packaging") return "Se define en cada producto";
  const reference = references[uom.category];
  if (uom.factor === null || !reference) return "Sin conversión";
  return `1 ${uom.abbreviation} = ${number(uom.factor)} ${reference.abbreviation}`;
}
