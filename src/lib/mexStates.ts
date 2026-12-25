import { normalizeText } from "@/components/ui/form/useCombobox";

// Los 32 estados. Se guarda el nombre, como hasta ahora; el back reconoce todos estos para la Carta Porte
// (ERP-Backend, constants/sat-carta-porte.ts)
export const MEX_STATE_OPTIONS = [
  "Aguascalientes",
  "Baja California",
  "Baja California Sur",
  "Campeche",
  "Chiapas",
  "Chihuahua",
  "Ciudad de México",
  "Coahuila",
  "Colima",
  "Durango",
  "Estado de México",
  "Guanajuato",
  "Guerrero",
  "Hidalgo",
  "Jalisco",
  "Michoacán",
  "Morelos",
  "Nayarit",
  "Nuevo León",
  "Oaxaca",
  "Puebla",
  "Querétaro",
  "Quintana Roo",
  "San Luis Potosí",
  "Sinaloa",
  "Sonora",
  "Tabasco",
  "Tamaulipas",
  "Tlaxcala",
  "Veracruz",
  "Yucatán",
  "Zacatecas",
].map((name) => ({ value: name, label: name }));

/** Domicilio en México (o sin país, que se guarda como México). */
export const isMexico = (country: string | null | undefined) => ["", "mexico", "mx", "mex"].includes(normalizeText(country ?? "").trim());
