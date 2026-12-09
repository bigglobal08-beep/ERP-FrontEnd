"use client";

import type { FieldPath, FieldValues } from "react-hook-form";
import { CFDI_USES, TAX_REGIMES } from "@/lib/sat/catalogs";
import FieldMany2one from "./FieldMany2one";
import FieldText from "./FieldText";
import FormGroup from "./FormGroup";

// Datos fiscales de un receptor (RFC, razón social, régimen, CP fiscal y uso de CFDI) para cualquier formulario:
// clientes, y después proveedores y empresas. `name` es el objeto en el formulario ("fiscal"); sus reglas viven en
// schemas/fiscal.schema.ts. Mismas claves del SAT que el back. required: marca los campos con * (al facturar).
export default function FieldsFiscal<TFieldValues extends FieldValues = FieldValues>({
  name = "fiscal",
  title = "Datos fiscales",
  description,
  required = false,
  withCfdiUse = true,
}: {
  name?: string;
  title?: string;
  description?: string;
  required?: boolean;
  // Uso de CFDI: solo para receptores (clientes); los proveedores no lo llevan
  withCfdiUse?: boolean;
}) {
  const field = (key: string) => `${name}.${key}` as FieldPath<TFieldValues>;
  const mark = required ? " *" : "";
  return (
    <FormGroup title={title} description={description} md={2} lg={3}>
      <FieldText<TFieldValues> name={field("rfc")} label={`RFC${mark}`} maxLength={13} className="uppercase" hint="12 caracteres persona moral, 13 física" />
      <FieldText<TFieldValues> name={field("businessName")} label={`Razón social${mark}`} maxLength={254} hint="Como aparece en la constancia fiscal" />
      <FieldMany2one<TFieldValues> name={field("taxRegime")} label={`Régimen fiscal${mark}`} options={TAX_REGIMES} allowClear placeholder="Buscar régimen" />
      <FieldText<TFieldValues> name={field("zipCode")} label={`CP fiscal${mark}`} inputMode="numeric" maxLength={5} />
      {withCfdiUse && <FieldMany2one<TFieldValues> name={field("cfdiUse")} label={`Uso de CFDI${mark}`} options={CFDI_USES} allowClear placeholder="Buscar uso" />}
    </FormGroup>
  );
}
