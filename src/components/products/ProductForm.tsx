"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { fetchUsedSatProductKeys, searchSatProductKeys } from "@/app/actions/sat-actions";
import {
  addProductImage,
  createProduct,
  setProductImages,
  updateProduct,
} from "@/app/actions/products-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldImages, { type GalleryItem } from "@/components/ui/form/FieldImages";
import FieldMany2many from "@/components/ui/form/FieldMany2many";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldTags from "@/components/ui/form/FieldTags";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs from "@/components/ui/form/FormTabs";
import { ProductPurchaseHistory, ProductSalesHistory } from "./ProductHistory";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import {
  INVOICE_POLICIES,
  MAX_PRODUCT_IMAGES,
  TAX_OBJECTS,
  PRODUCT_TRACKINGS,
  PRODUCT_TYPES,
  type IProduct,
  type ProductLabels,
} from "@/lib/products/interface";
import { satProductKeyOption, type ISatProductKey } from "@/lib/sat/interface";
import { taxOption, type ITax } from "@/lib/taxes/interface";
import type { IUom } from "@/lib/uoms/interface";
import { productSchema, toProductInput, toProductValues, type ProductSchemaType } from "@/schemas/product.schema";
import ProductFixedLocations from "./ProductFixedLocations";
import ProductStockDetail from "./ProductStockDetail";
import ProductPricesTab from "./ProductPricesTab";
import ProductUomsTab from "./ProductUomsTab";
import { PRODUCTS_PATH, productHref } from "@/lib/products/routes";

type Values = ProductSchemaType;

const TABS = [
  { id: "general", label: "Información general" },
  { id: "classification", label: "Clasificación" },
  { id: "uoms", label: "Unidades" },
  { id: "prices", label: "Precios de venta" },
  { id: "inventory", label: "Inventario" },
  { id: "accounting", label: "Contabilidad" },
];

// Marcas y categorías no tienen colección propia: el valor y el texto son el mismo
const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

// Búsqueda de claves SAT contra el back (el catálogo tiene más de 50,000). Sin texto: las que más usa la empresa
const loadSatProductKeys = async (search: string) => {
  const res = search.trim() ? await searchSatProductKeys(search) : await fetchUsedSatProductKeys();
  return res.success ? (res.data ?? []).map(satProductKeyOption) : [];
};

const dateText = (date: string) =>
  new Date(date).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

/**
 * Aplica la galería del formulario en el back, en este orden para no pasar nunca de 5:
 *  1. Quita las que se eliminaron (y ordena las que quedan).
 *  2. Sube las nuevas (se agregan al final).
 *  3. Si hubo nuevas, deja el orden final que eligió el usuario.
 * null si no hubo cambios.
 */
async function saveGallery(id: string, before: string[], items: GalleryItem[]): Promise<ActionResponse<IProduct> | null> {
  const kept = items.flatMap((item) => (item instanceof File ? [] : [item.id]));
  const files = items.filter((item): item is File => item instanceof File);
  let last: ActionResponse<IProduct> | null = null;

  if (kept.join() !== before.join()) {
    last = await setProductImages(id, kept);
    if (!last.success) return last;
  }

  const newIds: string[] = [];
  for (const file of files) {
    const formData = new FormData();
    formData.append("image", file);
    last = await addProductImage(id, formData);
    if (!last.success) return last;
    newIds.push(String(last.dataExtra?.imageId));
  }

  if (files.length) {
    let next = 0;
    const final = items.map((item) => (item instanceof File ? newIds[next++] : item.id));
    if (final.join() !== [...kept, ...newIds].join()) last = await setProductImages(id, final);
  }
  return last;
}

/**
 * Alta y ficha de un producto. Con `product` abre en solo lectura y el botón Editar habilita los campos
 * del mismo producto; sin `product` es el formulario de alta.
 */
export default function ProductForm({
  product,
  labels,
  uoms,
  taxes,
  satProductKey = null,
  canEdit,
  fieldAccess = {},
  history = { purchases: false, sales: false },
}: {
  product?: IProduct;
  labels: ProductLabels;
  // Catálogo de unidades de la empresa (pestaña Unidades)
  uoms: IUom[];
  // Catálogo de impuestos de la empresa (pestaña Contabilidad)
  taxes: ITax[];
  // Clave SAT que ya tiene el producto, para mostrar su descripción (null si no tiene o no está en el catálogo)
  satProductKey?: ISatProductKey | null;
  canEdit: boolean;
  // Campos ocultos o de solo lectura para el usuario de la sesión
  fieldAccess?: FieldAccess;
  // Pestañas Compras y Ventas (historial): solo en la ficha, con el módulo contratado y permiso de verlo
  history?: { purchases: boolean; sales: boolean };
}) {
  const isCreate = !product;
  const router = useRouter();
  const [tab, setTab] = useState("general");
  // Historiales: se cargan la primera vez que se abre su pestaña
  const [opened, setOpened] = useState<string[]>([]);
  const tabs = [
    ...TABS,
    ...(product && history.purchases ? [{ id: "purchases", label: "Compras" }] : []),
    ...(product && history.sales ? [{ id: "sales", label: "Ventas" }] : []),
  ];
  const changeTab = (id: string) => {
    setTab(id);
    if (!opened.includes(id)) setOpened([...opened, id]);
  };
  const baseUnit = uoms.find((uom) => uom.id === product?.baseUomId)?.abbreviation ?? "";
  // Unidad base por defecto: Pieza (la referencia de la categoría Unidad)
  const defaultUomId = uoms.find((uom) => uom.category === "unit" && uom.isReference)?.id ?? "";
  // Impuesto por defecto: IVA 16% (el precargado con código iva16)
  const defaultTaxId = taxes.find((tax) => tax.code === "iva16")?.id ?? "";
  const methods = useZodForm(productSchema, { defaultValues: toProductValues(product, defaultUomId, defaultTaxId) });
  // Se ofrecen los activos, más los que ya tenga el producto aunque estén inactivos
  const taxOptions = taxes
    .filter((tax) => tax.active || product?.saleTaxIds.includes(tax.id) || product?.purchaseTaxIds.includes(tax.id))
    .map(taxOption);
  const showError = useActionError(methods.setError);
  const [productType, tracking, expiryTracking] = useWatch({ control: methods.control, name: ["type", "tracking", "expiryTracking"] });

  // Primero los datos; la galería va después porque necesita el id del producto
  const save = async (values: Values) => {
    const res = product
      ? await updateProduct(product.id, toProductInput(values))
      : await createProduct(toProductInput(values));
    const id = product?.id ?? res.data?.id;
    // Sin permiso sobre las imágenes no se toca la galería (el back lo rechazaría)
    if (!res.success || !id || fieldAccess.images) return { res, gallery: null };
    return { res, gallery: await saveGallery(id, product?.images.map((image) => image.id) ?? [], values.images) };
  };

  const onSubmit = async (values: Values) => {
    const { res, gallery } = await withLoading(save(values), "Guardando producto...");
    if (!res.success) {
      await showError(res);
      return false;
    }

    // El producto ya se guardó aunque fallen las imágenes: en el alta no se regresa al form (se duplicaría)
    if (gallery && !gallery.success) {
      await showError({ ...gallery, message: `El producto se guardó, pero las imágenes no: ${gallery.message}` });
      if (!isCreate) return false;
    } else {
      await modalSuccess(res.message);
    }
    // El alta queda limpia para el siguiente producto (FormLayout resetAfterSave limpia los campos)
    if (isCreate) changeTab("general");
    if (isCreate) router.push(res.data?.id ? productHref(res.data.id) : PRODUCTS_PATH);
    else router.refresh();
  };

  return (
    <FormLayout
      fullHeight
      methods={methods}
      onSubmit={onSubmit}
      readMode={!isCreate}
      canEdit={canEdit}
      fieldAccess={fieldAccess}
      resetAfterSave={isCreate}
    >
      {/* Las pestañas van fuera de FormFields: funcionan en solo lectura */}
      <FormTabs tabs={tabs} value={tab} onChange={changeTab} />

      <FormFields disabled={!canEdit}>
        {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
        <div className={tab === "general" ? "flex flex-col gap-4" : "hidden"}>
          <FieldImages<Values>
            name="images"
            label="Imágenes"
            max={MAX_PRODUCT_IMAGES}
            hint={`Hasta ${MAX_PRODUCT_IMAGES} imágenes JPG, PNG o WebP de máximo 2 MB. La primera es la principal; muévelas con las flechas.`}
          />
          <FormGroup md={2}>
            <FieldText<Values> name="name" label="Nombre *" maxLength={150} />
            <FieldSelect<Values>
              name="type"
              label="Tipo *"
              options={PRODUCT_TYPES}
              // Un servicio no lleva inventario: sin lote ni serie
              onChange={(value, form) => {
                if (value === "service") {
                  form.setValue("tracking", "none", { shouldDirty: true });
                  form.setValue("expiryTracking", false, { shouldDirty: true });
                  form.setValue("shelfLifeDays", null, { shouldDirty: true });
                }
              }}
            />
            <FieldText<Values> name="sku" label="SKU" maxLength={60} hint="Código interno; no se repite en tu empresa" />
            <FieldText<Values> name="barcode" label="Código de barras" maxLength={60} />
            <ConditionalRender cond={!isCreate}>
              <FieldBoolean<Values> name="active" label="Producto activo" variant="toggle" />
            </ConditionalRender>
          </FormGroup>
          <FormGroup>
            <FieldTextarea<Values> name="description" label="Descripción" maxLength={2000} rows={4} />
          </FormGroup>
        </div>

        <div className={tab === "classification" ? "" : "hidden"}>
          <FormGroup md={2}>
            <FieldMany2one<Values>
              name="category"
              label="Categoría"
              options={toOptions(labels.categories)}
              allowCreate
              maxLength={200}
              placeholder="Buscar o crear, ej. Soldadura / Electrodos"
              hint="Separa los niveles con /"
            />
            <FieldMany2one<Values>
              name="brand"
              label="Marca"
              options={toOptions(labels.brands)}
              allowCreate
              maxLength={80}
              placeholder="Buscar o crear marca"
            />
            <FieldMany2one<Values>
              name="family"
              label="Familia"
              options={toOptions(labels.families)}
              allowCreate
              maxLength={120}
              placeholder="Buscar o crear, ej. Electrodo 7018"
              hint="Agrupa las presentaciones de un mismo artículo (medidas, diámetros...)"
            />
          </FormGroup>
          <FormGroup>
            <FieldTags<Values> name="tags" label="Etiquetas" options={labels.tags} />
          </FormGroup>
        </div>

        <div className={tab === "uoms" ? "" : "hidden"}>
          <ProductUomsTab uoms={uoms} />
        </div>

        <div className={tab === "prices" ? "" : "hidden"}>
          <ProductPricesTab uoms={uoms} taxes={taxes} showWithTaxes={fieldAccess.saleTaxIds !== "hidden"} />
        </div>

        <div className={tab === "inventory" ? "" : "hidden"}>
          {productType === "service" ? (
            <p className="text-base-content/60 text-sm">Un servicio no lleva inventario: no tiene existencias, lotes ni series.</p>
          ) : (
            <FormGroup
              md={2}
              title="Trazabilidad"
              description="Cómo se identifica cada pieza en entradas, salidas y traspasos. No se cambia cuando el producto ya tiene movimientos de inventario."
            >
              <FieldSelect<Values>
                name="tracking"
                label="Control *"
                options={PRODUCT_TRACKINGS}
                hint={PRODUCT_TRACKINGS.find((item) => item.value === tracking)?.hint}
                // La caducidad solo va con lote
                onChange={(value, form) => {
                  if (value !== "lot") {
                    form.setValue("expiryTracking", false, { shouldDirty: true });
                    form.setValue("shelfLifeDays", null, { shouldDirty: true });
                  }
                }}
              />
              <ConditionalRender cond={tracking === "lot"}>
                <FieldBoolean<Values>
                  name="expiryTracking"
                  label="Controla caducidad"
                  variant="toggle"
                  hint="Cada lote lleva fecha de caducidad y se surte primero lo que caduca antes"
                  onChange={(value, form) => {
                    if (!value) form.setValue("shelfLifeDays", null, { shouldDirty: true });
                  }}
                />
              </ConditionalRender>
              <ConditionalRender cond={tracking === "lot" && !!expiryTracking}>
                <FieldNumber<Values>
                  name="shelfLifeDays"
                  label="Vida útil (días)"
                  widget="integer"
                  hint="Propone la caducidad al recibir; vacío = se captura a mano"
                />
              </ConditionalRender>
              <FieldBoolean<Values>
                name="requiresInspection"
                label="Requiere inspección de calidad"
                variant="toggle"
                hint="Lo que se compra entra a Cuarentena hasta liberarlo o rechazarlo"
              />
            </FormGroup>
          )}
          {/* Existencias por sucursal y almacén (solo si el usuario las ve y hay Inventario) */}
          {product?.stock && productType !== "service" && (
            <FormGroup title="Existencias" description="Disponible para vender en cada almacén de la empresa (sin merma, cuarentena ni lotes caducados): de dónde pedir el traspaso.">
              <ProductStockDetail productId={product.id} uom={uoms.find((uom) => uom.id === product.baseUomId)?.abbreviation} />
            </FormGroup>
          )}
          {productType !== "service" && (
            <FormGroup
              title="Ubicación fija por almacén"
              description="Dónde se guarda el producto en cada almacén que controla ubicaciones. Se propone al capturar entradas, salidas y traspasos; se puede cambiar en cada documento."
            >
              <ProductFixedLocations />
            </FormGroup>
          )}
        </div>

        {product && opened.includes("purchases") && (
          <div className={tab === "purchases" ? "" : "hidden"}>
            <ProductPurchaseHistory productId={product.id} unit={baseUnit} />
          </div>
        )}
        {product && opened.includes("sales") && (
          <div className={tab === "sales" ? "" : "hidden"}>
            <ProductSalesHistory productId={product.id} unit={baseUnit} />
          </div>
        )}

        <div className={tab === "accounting" ? "" : "hidden"}>
          <FormGroup md={2} title="Impuestos" description="Los precios se capturan sin impuestos. El cálculo fiscal del CFDI lo hace Facturación.">
            <FieldSelect<Values>
              name="taxObject"
              label="Objeto de impuesto *"
              options={TAX_OBJECTS}
              hint="02 lleva impuestos de venta; 01 y 03 no los desglosan en el CFDI"
              // 01 y 03 no llevan impuestos de venta; al regresar a 02 se propone IVA 16%
              onChange={(value, form) => {
                if (value !== "02") form.setValue("saleTaxIds", [], { shouldDirty: true });
                else if (!form.getValues("saleTaxIds").length && defaultTaxId) form.setValue("saleTaxIds", [defaultTaxId], { shouldDirty: true });
              }}
            />
            <div className="hidden md:block" />
            <FieldMany2many<Values> name="saleTaxIds" label="Impuestos de venta" options={taxOptions} emptyText="Sin impuestos" />
            <FieldMany2many<Values> name="purchaseTaxIds" label="Impuestos de compra" options={taxOptions} emptyText="Sin impuestos" />
          </FormGroup>
          <FormGroup md={2} title="Facturación">
            <FieldSelect<Values>
              name="invoicePolicy"
              label="Política de facturación *"
              options={INVOICE_POLICIES}
              hint="Ordenadas: se factura lo pedido. Entregadas: solo lo que ya se surtió"
            />
            <FieldMany2one<Values>
              name="satProductKey"
              label="Clave de producto SAT"
              options={satProductKey ? [satProductKeyOption(satProductKey)] : []}
              loadOptions={loadSatProductKeys}
              allowClear
              emptyValue=""
              showRawValue
              placeholder="Busca por clave o por palabras, ej. electrodo"
              emptySearchText="Escribe la clave o una palabra para buscar"
              suggestionsTitle="Más usadas en tu empresa"
              hint="c_ClaveProdServ: se usará al facturar"
            />
          </FormGroup>
        </div>
      </FormFields>

      {product && (
        <p className="text-base-content/60 mt-4 text-center text-xs">
          Creado el {dateText(product.createdAt)} · Última modificación el {dateText(product.updatedAt)}
        </p>
      )}
    </FormLayout>
  );
}
