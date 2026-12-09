"use client";

import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";
import { createTax, updateTax } from "@/app/actions/taxes-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { SAT_TAXES, TAX_FACTORS, TAX_KINDS, type ITax } from "@/lib/taxes/interface";
import { taxHref, TAXES_PATH } from "@/lib/taxes/routes";
import { taxSchema, toTaxInput, toTaxValues, type TaxSchemaType } from "@/schemas/tax.schema";

type Values = TaxSchemaType;

// La tasa se muestra en % en el formulario; el back la guarda de 0 a 1
const mapField = (field: string) => (field === "rate" ? "amount" : field);

/**
 * Alta y ficha de un impuesto. Con `tax` abre en solo lectura y Editar habilita los campos.
 * Impuesto SAT, tipo, factor y tasa quedan bloqueados si ya lo usan productos (el back también lo valida).
 */
export default function TaxForm({ tax, canEdit }: { tax?: ITax; canEdit: boolean }) {
  const isCreate = !tax;
  const router = useRouter();
  const methods = useZodForm(taxSchema, { defaultValues: toTaxValues(tax) });
  const showError = useActionError(methods.setError, mapField);
  const factorType = useWatch({ control: methods.control, name: "factorType" });
  const locked = !!tax?.inUse;

  const onSubmit = async (values: Values) => {
    const input = toTaxInput(values);
    const res = await withLoading(tax ? updateTax(tax.id, input) : createTax(input), "Guardando impuesto...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    if (isCreate) router.push(res.data?.id ? taxHref(res.data.id) : TAXES_PATH);
    else router.refresh();
  };

  return (
    <FormLayout
      fullHeight methods={methods} onSubmit={onSubmit} readMode={!isCreate} canEdit={canEdit} resetAfterSave={isCreate}>
      <FormFields disabled={!canEdit}>
        <div className="flex flex-col gap-4">
          <FormGroup md={2}>
            <FieldText<Values> name="name" label="Nombre *" maxLength={40} placeholder="Ej. IVA 16%, Ret. ISR 10%" />
            <ConditionalRender cond={!isCreate}>
              <FieldBoolean<Values> name="active" label="Impuesto activo" variant="toggle" />
            </ConditionalRender>
          </FormGroup>

          {/* Datos fiscales: bloqueados si ya lo usan productos */}
          <fieldset disabled={locked} className="min-w-0">
            <FormGroup md={4}>
              <FieldSelect<Values> name="satTax" label="Impuesto SAT *" options={SAT_TAXES} />
              <FieldSelect<Values> name="kind" label="Tipo *" options={TAX_KINDS} />
              <FieldSelect<Values> name="factorType" label="Tipo de factor *" options={TAX_FACTORS} />
              {factorType !== "Exento" &&
                (factorType === "Tasa" ? (
                  <FieldNumber<Values> name="amount" label="Tasa (%) *" widget="float" decimals={4} hint="Ej. 16 para 16%" />
                ) : (
                  <FieldNumber<Values> name="amount" label="Cuota (MXN por unidad) *" widget="float" decimals={4} />
                ))}
            </FormGroup>
            {locked && (
              <p className="text-warning mt-2 text-sm">
                Ya lo usan productos: no puede cambiar de impuesto, tipo, factor ni tasa. Si necesitas otra tasa, crea otro impuesto.
              </p>
            )}
          </fieldset>
        </div>
      </FormFields>
    </FormLayout>
  );
}
