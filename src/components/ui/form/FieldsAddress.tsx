"use client";

import type { FieldPath, FieldValues } from "react-hook-form";
import FieldText from "./FieldText";
import FormGroup from "./FormGroup";

// Domicilio (calle, números, colonia, ciudad, estado, CP y país) para cualquier formulario: empresas, sucursales,
// y después clientes, proveedores... `name` es el objeto en el formulario ("address"); sus reglas viven en
// schemas/address.schema.ts. Mismas columnas que el back (companies-clients y branches).
export default function FieldsAddress<TFieldValues extends FieldValues = FieldValues>({
  name = "address",
  title = "Domicilio",
  description,
}: {
  name?: string;
  title?: string;
  description?: string;
}) {
  const field = (key: string) => `${name}.${key}` as FieldPath<TFieldValues>;
  return (
    <FormGroup title={title} description={description} md={2} lg={3}>
      <FieldText<TFieldValues> name={field("street")} label="Calle *" maxLength={160} />
      <FieldText<TFieldValues> name={field("exteriorNumber")} label="Número exterior *" maxLength={20} />
      <FieldText<TFieldValues> name={field("interiorNumber")} label="Número interior" maxLength={20} />
      <FieldText<TFieldValues> name={field("neighborhood")} label="Colonia *" maxLength={120} />
      <FieldText<TFieldValues> name={field("city")} label="Ciudad *" maxLength={120} />
      <FieldText<TFieldValues> name={field("state")} label="Estado *" maxLength={120} />
      <FieldText<TFieldValues> name={field("zipCode")} label="Código postal *" inputMode="numeric" maxLength={5} />
      <FieldText<TFieldValues> name={field("country")} label="País *" maxLength={80} />
    </FormGroup>
  );
}
