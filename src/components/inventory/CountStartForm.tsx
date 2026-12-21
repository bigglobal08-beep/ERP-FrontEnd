"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import { z } from "zod";
import { fetchInventoryLocations, searchInventoryProducts, startCount } from "@/app/actions/inventory-actions";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { COUNT_SCOPES, type IInventoryLocation, type IInventoryWarehouse } from "@/lib/inventory/interface";
import { inventoryCountHref } from "@/lib/inventory/routes";
import toast from "react-hot-toast";

const schema = z
  .object({
    warehouseId: z.string().min(1, "Elige el almacén"),
    date: z.string().min(1, "Indica la fecha"),
    purpose: z.enum(["cycle", "initial"]),
    scope: z.enum(["full", "locations", "products"]),
    locationIds: z.array(z.string()),
    productIds: z.array(z.string()),
    notes: z.string().trim().max(500, "Máximo 500 caracteres"),
  })
  .superRefine((values, ctx) => {
    if (values.scope === "locations" && !values.locationIds.length) ctx.addIssue({ code: "custom", path: ["locationIds"], message: "Elige al menos una ubicación" });
    if (values.scope === "products" && !values.productIds.length) ctx.addIssue({ code: "custom", path: ["productIds"], message: "Elige al menos un producto" });
  });
type Values = z.input<typeof schema>;

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

/** Inicia un conteo: almacén, propósito y alcance. Al guardarse toma la foto de lo que dice el sistema. */
export default function CountStartForm({ warehouses, canInitial }: { warehouses: IInventoryWarehouse[]; canInitial: boolean }) {
  const router = useRouter();
  const methods = useZodForm(schema, { defaultValues: { warehouseId: "", date: today(), purpose: "cycle", scope: "full", locationIds: [], productIds: [], notes: "" } });
  const showError = useActionError(methods.setError);
  const [warehouseId, scope, purpose] = useWatch({ control: methods.control, name: ["warehouseId", "scope", "purpose"] });
  const warehouse = warehouses.find((item) => item.id === warehouseId);
  const [loaded, setLoaded] = useState<{ warehouseId: string; list: IInventoryLocation[] }>({ warehouseId: "", list: [] });
  const locations = loaded.warehouseId === warehouseId ? loaded.list : [];
  // Productos ya vistos en la búsqueda (para mostrar el nombre de los elegidos)
  const [productOptions, setProductOptions] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    if (!warehouse?.usesLocations) return;
    let alive = true;
    fetchInventoryLocations(warehouse.id).then((res) => alive && setLoaded({ warehouseId: warehouse.id, list: res.data ?? [] }));
    return () => {
      alive = false;
    };
  }, [warehouse]);

  const onSubmit = async (values: z.output<typeof schema>) => {
    const res = await withLoading(startCount({ ...values, scope: values.purpose === "initial" ? "full" : values.scope, notes: values.notes || null }), "Tomando la foto del sistema...");
    if (!res.success) {
      await showError(res);
      return false;
    }
    toast.success(res.message);
    if (res.data?.id) router.push(inventoryCountHref(res.data.id));
  };

  // readMode={false}: alta, con el botón Iniciar conteo al final (sin readMode, FormLayout no pinta botones)
  return (
    <FormLayout
        lockBranch methods={methods} onSubmit={onSubmit} readMode={false} submitLabel="Iniciar conteo">
      <FormFields>
        <div className="flex flex-col gap-6">
          <FormGroup md={2} lg={3}>
            <FieldMany2one<Values>
              name="warehouseId"
              label="Almacén *"
              options={warehouses.filter((item) => item.active && item.type !== "transit").map((item) => ({ value: item.id, label: `${item.code} · ${item.name}`, hint: item.branchName ?? undefined }))}
              placeholder="Elige el almacén"
              onChange={(_value, form) => {
                form.setValue("locationIds", []);
                if (form.getValues("scope") === "locations") form.setValue("scope", "full");
              }}
            />
            <FieldDate<Values> name="date" label="Fecha *" />
            <FieldText<Values> name="notes" label="Notas" maxLength={500} />
          </FormGroup>
          {/* La carga inicial por conteo pide también poder crear cargas iniciales */}
          {canInitial && (
            <FormGroup title="Propósito">
              <FieldRadio<Values>
                name="purpose"
                options={[
                  { value: "cycle", label: "Conteo: las diferencias generan un ajuste por autorizar" },
                  { value: "initial", label: "Carga inicial por conteo: el almacén arranca sin existencias y lo contado entra con su costo" },
                ]}
              />
            </FormGroup>
          )}
          {purpose === "cycle" && (
            <FormGroup title="Alcance" md={2}>
              <FieldSelect<Values>
                name="scope"
                label="Qué se cuenta *"
                options={COUNT_SCOPES.filter((item) => item.value !== "locations" || warehouse?.usesLocations).map((item) => ({ value: item.value, label: item.label }))}
                hint={COUNT_SCOPES.find((item) => item.value === scope)?.hint}
              />
              {scope === "locations" && (
                <FieldMany2many<Values>
                  name="locationIds"
                  label="Ubicaciones *"
                  options={locations.map((location) => ({ value: location.id, label: location.fullCode, hint: location.name }))}
                  placeholder="Agregar ubicación"
                  hint="Incluye sus ubicaciones internas"
                />
              )}
              {scope === "products" && (
                <FieldMany2many<Values>
                  name="productIds"
                  label="Productos *"
                  options={productOptions}
                  loadOptions={async (search) => {
                    const found = ((await searchInventoryProducts(search)).data ?? []).map((product) => ({ value: product.id, label: `${product.sku ? `${product.sku} · ` : ""}${product.name}` }));
                    setProductOptions((current) => [...current, ...found.filter((item) => !current.some((known) => known.value === item.value))]);
                    return found;
                  }}
                  placeholder="Buscar producto"
                />
              )}
            </FormGroup>
          )}
        </div>
      </FormFields>
    </FormLayout>
  );
}
