"use client";

import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";
import { fetchUsedSatUnitKeys, searchSatUnitKeys } from "@/app/actions/sat-actions";
import { createUom, updateUom } from "@/app/actions/uoms-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { satUnitKeyOption, type ISatUnitKey } from "@/lib/sat/interface";
import { UOM_CATEGORIES, uomEquivalence, type IUom, type UomReferences } from "@/lib/uoms/interface";
import { toUomInput, toUomValues, uomSchema, type UomSchemaInput, type UomSchemaType } from "@/schemas/uom.schema";
import { UOMS_PATH, uomHref } from "@/lib/uoms/routes";

type Values = UomSchemaInput;

// Búsqueda de claves de unidad del SAT contra el back. Sin texto: las que más usan las unidades de la empresa
const loadSatUnitKeys = async (search: string) => {
  const res = search.trim() ? await searchSatUnitKeys(search) : await fetchUsedSatUnitKeys();
  return res.success ? (res.data ?? []).map(satUnitKeyOption) : [];
};

/**
 * Alta y ficha de una unidad de medida. Con `uom` abre en solo lectura y Editar habilita los campos.
 * Categoría y factor quedan bloqueados en la unidad de referencia y en las que ya usan productos (el back también lo valida).
 */
export default function UomForm({
  uom,
  references,
  satUnitKey = null,
  canEdit,
}: {
  uom?: IUom;
  references: UomReferences;
  // Clave SAT que ya tiene la unidad, para mostrar su nombre (null si no está en el catálogo)
  satUnitKey?: ISatUnitKey | null;
  canEdit: boolean;
}) {
  const isCreate = !uom;
  const router = useRouter();
  const methods = useZodForm(uomSchema, { defaultValues: toUomValues(uom) });
  const showError = useActionError(methods.setError);
  const [category, abbreviation, factor] = useWatch({ control: methods.control, name: ["category", "abbreviation", "factor"] });

  const locked = !!uom && (uom.isReference || !!uom.inUse);
  const reference = references[category];
  const isPackaging = category === "packaging";

  const onSubmit = async (values: UomSchemaType) => {
    const input = toUomInput(values);
    const res = await withLoading(uom ? updateUom(uom.id, input) : createUom(input), "Guardando unidad...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    await modalSuccess(res.message);
    if (isCreate) router.push(res.data?.id ? uomHref(res.data.id) : UOMS_PATH);
    else router.refresh();
  };

  return (
    <FormLayout
      fullHeight methods={methods} onSubmit={onSubmit} readMode={!isCreate} canEdit={canEdit} resetAfterSave={isCreate}>
      <FormFields disabled={!canEdit}>
        <div className="flex flex-col gap-4">
          <FormGroup md={2}>
            <FieldText<Values> name="name" label="Nombre *" maxLength={40} />
            <FieldText<Values> name="abbreviation" label="Abreviatura *" maxLength={10} hint="Ej. kg, m, pza, cja" />
            <FieldMany2one<Values>
              name="satUnitKey"
              label="Clave de unidad SAT *"
              options={satUnitKey ? [satUnitKeyOption(satUnitKey)] : []}
              loadOptions={loadSatUnitKeys}
              emptyValue=""
              showRawValue
              placeholder="Busca por clave o nombre, ej. H87 o pieza"
              emptySearchText="Escribe la clave o el nombre para buscar"
              suggestionsTitle="Más usadas en tu empresa"
              hint="c_ClaveUnidad, la que viaja en el CFDI"
            />
            <FieldNumber<Values>
              name="decimals"
              label="Decimales permitidos *"
              widget="integer"
              hint="0 = solo cantidades enteras (pieza, caja)"
            />
          </FormGroup>

          {/* Categoría y factor: bloqueados en la referencia y en unidades en uso */}
          <fieldset disabled={locked} className="min-w-0">
            <FormGroup md={2}>
              <FieldSelect<Values> name="category" label="Categoría *" options={UOM_CATEGORIES} />
              {!isPackaging && (
                <FieldNumber<Values>
                  name="factor"
                  label={reference ? `Equivale a (${reference.abbreviation})` : "Factor"}
                  widget="float"
                  decimals={6}
                  hint={
                    reference
                      ? `Cuántos ${reference.name.toLowerCase()} vale 1 ${abbreviation || "unidad"}. Vacío = sin conversión`
                      : "Vacío = sin conversión"
                  }
                />
              )}
            </FormGroup>
            <p className="text-base-content/60 mt-2 text-sm">
              {isPackaging
                ? "Los empaques no llevan factor: su contenido (Caja = 25 piezas) se define en cada producto."
                : uomEquivalence(
                    { abbreviation: abbreviation || "unidad", category, factor: factor ?? null, isReference: !!uom?.isReference },
                    references,
                  )}
            </p>
            {locked && (
              <p className="text-warning mt-1 text-sm">
                {uom?.isReference
                  ? "Es la unidad de referencia de su categoría: no cambia de categoría ni de factor."
                  : "Ya la usan productos: no puede cambiar de categoría ni de factor."}
              </p>
            )}
          </fieldset>

          <ConditionalRender cond={!isCreate && !uom?.isReference}>
            <FieldBoolean<Values> name="active" label="Unidad activa" variant="toggle" />
          </ConditionalRender>
        </div>
      </FormFields>
    </FormLayout>
  );
}
