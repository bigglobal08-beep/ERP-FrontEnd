import { z } from "zod";

// Domicilio: mismas reglas que el back (companies-clients y branches). Lo usan FieldsAddress y cada esquema que
// lleve dirección (empresa, sucursal...).
const required = (label: string, max: number) =>
  z.string().trim().min(1, `${label}: campo obligatorio`).max(max, `${label}: máximo ${max} caracteres`);

export const addressSchema = z.object({
  street: required("Calle", 160),
  exteriorNumber: required("Número exterior", 20),
  interiorNumber: z.string().trim().max(20, "Número interior: máximo 20 caracteres"),
  neighborhood: required("Colonia", 120),
  city: required("Ciudad", 120),
  state: required("Estado", 120),
  zipCode: z.string().trim().regex(/^\d{5}$/, "El código postal debe tener 5 dígitos"),
  country: required("País", 80),
});

export type AddressValues = z.input<typeof addressSchema>;

export interface IAddress {
  street: string;
  exteriorNumber: string;
  interiorNumber: string | null;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export const toAddressValues = (address?: IAddress | null): AddressValues => ({
  street: address?.street ?? "",
  exteriorNumber: address?.exteriorNumber ?? "",
  interiorNumber: address?.interiorNumber ?? "",
  neighborhood: address?.neighborhood ?? "",
  city: address?.city ?? "",
  state: address?.state ?? "",
  zipCode: address?.zipCode ?? "",
  country: address?.country ?? "México",
});

/** "Blvd. López Mateos 200 int. 3, Centro, León, Guanajuato, 37000" */
export function formatAddress(address?: IAddress | null): string {
  if (!address) return "";
  const street = [address.street, address.exteriorNumber, address.interiorNumber ? `int. ${address.interiorNumber}` : ""]
    .filter(Boolean)
    .join(" ");
  return [street, address.neighborhood, address.city, address.state, address.zipCode].filter(Boolean).join(", ");
}
