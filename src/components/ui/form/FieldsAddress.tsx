"use client";

import type { FieldPath, FieldValues } from "react-hook-form";
import FieldAutocomplete from "./FieldAutocomplete";
import FieldState from "./FieldState";
import FieldText from "./FieldText";
import FormGroup from "./FormGroup";
import usePostalCode from "./usePostalCode";

// Domicilio (calle, números, colonia, ciudad, estado, CP y país) para cualquier formulario: empresas, sucursales,
// y después clientes, proveedores... `name` es el objeto en el formulario ("address"); sus reglas viven en
// schemas/address.schema.ts. Mismas columnas que el back (companies-clients y branches).
// País y código postal van antes de lo que llenan (usePostalCode).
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
  const { neighborhoods, hint, onZipCodeChange } = usePostalCode(name);
  return (
    <FormGroup title={title} description={description} md={2} lg={3}>
      <FieldText<TFieldValues> name={field("street")} label="Calle *" maxLength={160} />
      <FieldText<TFieldValues> name={field("exteriorNumber")} label="Número exterior *" maxLength={20} />
      <FieldText<TFieldValues> name={field("interiorNumber")} label="Número interior" maxLength={20} />
      <FieldText<TFieldValues> name={field("country")} label="País *" maxLength={80} />
      <FieldText<TFieldValues>
        name={field("zipCode")}
        label="Código postal *"
        inputMode="numeric"
        maxLength={5}
        hint={hint}
        onChange={onZipCodeChange}
      />
      <FieldAutocomplete<TFieldValues>
        name={field("neighborhood")}
        label="Colonia *"
        options={neighborhoods}
        createLabel="Usar"
        maxLength={120}
      />
      <FieldText<TFieldValues> name={field("city")} label="Ciudad *" maxLength={120} />
      <FieldState<TFieldValues> name={field("state")} countryName={field("country")} label="Estado *" />
    </FormGroup>
  );
}
