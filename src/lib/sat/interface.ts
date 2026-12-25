import type { Many2oneOption } from "@/components/ui/form/FieldMany2one";

// Clave de producto o servicio del SAT (c_ClaveProdServ)
export interface ISatProductKey {
  key: string;
  description: string;
  includeIva: string;
  includeIeps: string;
  complement: string;
  similarWords: string;
  borderStimulus: boolean;
  validFrom: string | null;
  validTo: string | null;
  active: boolean;
}

// Clave de unidad del SAT (c_ClaveUnidad)
export interface ISatUnitKey {
  key: string;
  name: string;
  description: string;
  note: string;
  symbol: string;
  validFrom: string | null;
  validTo: string | null;
  active: boolean;
}

// Domicilio de un código postal (catálogos del SAT). city = municipio o alcaldía; muchos CP solo traen el estado
export interface ISatPostalCode {
  zipCode: string;
  // Escrito igual que en MEX_STATE_OPTIONS
  state: string;
  stateCode: string;
  city: string | null;
  locality: string | null;
  neighborhoods: string[];
}

// Opciones de FieldMany2one: el valor es la clave; se ve "23271810 · Electrodos para soldar"
export const satProductKeyOption = (item: ISatProductKey): Many2oneOption => ({
  value: item.key,
  label: `${item.key} · ${item.description}${item.active ? "" : " (no vigente)"}`,
  hint: item.similarWords ? item.similarWords.slice(0, 40) : undefined,
});

export const satUnitKeyOption = (item: ISatUnitKey): Many2oneOption => ({
  value: item.key,
  label: `${item.key} · ${item.name}${item.active ? "" : " (no vigente)"}`,
  hint: item.symbol || undefined,
});
