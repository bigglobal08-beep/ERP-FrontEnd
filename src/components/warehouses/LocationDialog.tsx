"use client";

import { useRouter } from "next/navigation";
import { useWatch } from "react-hook-form";
import { createLocation, updateLocation } from "@/app/actions/warehouses-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { LOCATION_CONDITIONS, LOCATION_FUNCTIONS, MAX_LOCATION_DEPTH, type ILocation } from "@/lib/warehouses/interface";
import {
  locationSchema,
  toLocationInput,
  toLocationValues,
  type LocationSchemaInput,
  type LocationSchemaType,
} from "@/schemas/warehouse-location.schema";

type Values = LocationSchemaInput;

/**
 * Alta o edición de una ubicación en un diálogo. El código completo se arma con el de la ubicación padre; al cambiar
 * el código o el padre, el back recalcula toda la rama. Las del sistema solo cambian nombre, condición, orden y código de barras.
 */
export default function LocationDialog({
  warehouseId,
  location,
  parentId,
  locations,
  onClose,
}: {
  warehouseId: string;
  // null = nueva
  location: ILocation | null;
  // Nueva dentro de otra
  parentId?: string | null;
  locations: ILocation[];
  onClose: () => void;
}) {
  const router = useRouter();
  const methods = useZodForm(locationSchema, { defaultValues: toLocationValues(location, parentId ?? null) });
  const showError = useActionError(methods.setError);
  const [parent, code] = useWatch({ control: methods.control, name: ["parentId", "code"] });
  const isSystem = !!location?.systemKey;

  // Padres posibles: activas, no del sistema, con espacio para un nivel más, y nunca ella misma ni su rama
  const byId = new Map(locations.map((item) => [item.id, item]));
  const insideSelf = (item: ILocation): boolean => {
    for (let current: ILocation | undefined = item; current; current = current.parentId ? byId.get(current.parentId) : undefined) {
      if (current.id === location?.id) return true;
    }
    return false;
  };
  const parentOptions = locations
    .filter((item) => item.active && !item.systemKey && item.depth < MAX_LOCATION_DEPTH && !(location && insideSelf(item)))
    .map((item) => ({ value: item.id, label: item.fullCode, hint: item.name }));
  const parentCode = parent ? byId.get(parent)?.fullCode : null;
  const preview = [parentCode, (code ?? "").trim().toUpperCase()].filter(Boolean).join("-");

  const onSubmit = async (values: LocationSchemaType) => {
    const input = toLocationInput(values);
    const res = await withLoading(location ? updateLocation(warehouseId, location.id, input) : createLocation(warehouseId, input), "Guardando ubicación...");
    if (!res.success) {
      // Código o código de barras repetido (409): en su campo
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={location ? `Editar ${location.fullCode}` : "Nueva ubicación"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FormGroup md={2}>
          <fieldset disabled={isSystem} className="min-w-0 md:col-span-2">
            <FieldMany2one<Values>
              name="parentId"
              label="Dentro de"
              options={parentOptions}
              allowClear
              placeholder="Sin ubicación padre (nivel principal)"
              hint={isSystem ? "Ubicación del sistema: no se mueve" : "Ej. el pasillo va dentro de su zona"}
            />
          </fieldset>
          <fieldset disabled={isSystem} className="min-w-0">
            <FieldText<Values> name="code" label="Código *" maxLength={10} hint={preview ? `Código completo: ${preview}` : "1 a 10 letras o números, ej. A, 02"} />
          </fieldset>
          <FieldText<Values> name="name" label="Nombre *" maxLength={80} placeholder="Ej. Pasillo 2" />
          <fieldset disabled={isSystem} className="min-w-0">
            <FieldSelect<Values> name="function" label="Función *" options={LOCATION_FUNCTIONS} />
          </fieldset>
          <FieldSelect<Values> name="condition" label="Condición especial" options={LOCATION_CONDITIONS} />
          <FieldNumber<Values> name="pickSequence" label="Orden de surtido" widget="integer" hint="Menor primero en el recorrido; vacío = al final" />
          <FieldText<Values> name="barcode" label="Código de barras" maxLength={40} hint="Vacío = se escanea el código completo" />
          <ConditionalRender cond={!!location && !isSystem}>
            <FieldBoolean<Values> name="active" label="Ubicación activa" variant="toggle" hint="Archivada: deja de recibir mercancía" />
          </ConditionalRender>
        </FormGroup>
        <button type="submit" className="btn btn-neutral btn-sm mt-3">
          Guardar
        </button>
      </FormLayout>
    </FormDialog>
  );
}
