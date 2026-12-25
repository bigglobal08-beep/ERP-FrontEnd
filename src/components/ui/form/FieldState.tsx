"use client";

import { useWatch, type FieldPath, type FieldValues } from "react-hook-form";
import { isMexico, MEX_STATE_OPTIONS } from "@/lib/mexStates";
import FieldMany2one from "./FieldMany2one";
import FieldText from "./FieldText";

/** Estado del domicilio: lista de los 32 estados si el país es México; texto libre en otro país. */
export default function FieldState<TFieldValues extends FieldValues = FieldValues>({
  name,
  countryName,
  label = "Estado",
}: {
  name: FieldPath<TFieldValues>;
  countryName: FieldPath<TFieldValues>;
  label?: string;
}) {
  const country = useWatch<TFieldValues>({ name: countryName }) as string | null | undefined;
  if (!isMexico(country)) return <FieldText<TFieldValues> name={name} label={label} maxLength={120} />;
  return (
    <FieldMany2one<TFieldValues>
      name={name}
      label={label}
      options={MEX_STATE_OPTIONS}
      allowClear
      emptyValue=""
      // Lo capturado antes como texto ("Jal.") se sigue viendo hasta que se elija de la lista
      showRawValue
    />
  );
}
