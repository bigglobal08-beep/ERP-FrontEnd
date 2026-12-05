"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  addProductImage,
  createProduct,
  setProductImages,
  updateProduct,
} from "@/app/actions/products-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldImages, { type GalleryItem } from "@/components/ui/form/FieldImages";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldTags from "@/components/ui/form/FieldTags";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormFields from "@/components/ui/form/FormFields";
import FormGroup from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type { ActionResponse } from "@/lib/definitions";
import {
  INVOICE_POLICIES,
  MAX_PRODUCT_IMAGES,
  PRODUCT_TYPES,
  type IProduct,
  type ProductLabels,
} from "@/lib/products/interface";
import type { IUom } from "@/lib/uoms/interface";
import { productSchema, toProductInput, toProductValues, type ProductSchemaType } from "@/schemas/product.schema";
import ProductPricesTab from "./ProductPricesTab";
import ProductUomsTab from "./ProductUomsTab";
import { PRODUCTS_PATH, productHref } from "@/lib/products/routes";

type Values = ProductSchemaType;

const TABS = [
  { id: "general", label: "Información general" },
  { id: "classification", label: "Clasificación" },
  { id: "uoms", label: "Unidades" },
  { id: "prices", label: "Precios de venta" },
  { id: "accounting", label: "Contabilidad" },
];

// Marcas y categorías no tienen colección propia: el valor y el texto son el mismo
const toOptions = (values: string[]) => values.map((value) => ({ value, label: value }));

const dateText = (date: string) =>
  new Date(date).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });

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
  canEdit,
}: {
  product?: IProduct;
  labels: ProductLabels;
  // Catálogo de unidades de la empresa (pestaña Unidades)
  uoms: IUom[];
  canEdit: boolean;
}) {
  const isCreate = !product;
  const router = useRouter();
  const [tab, setTab] = useState("general");
  // Unidad base por defecto: Pieza (la referencia de la categoría Unidad)
  const defaultUomId = uoms.find((uom) => uom.category === "unit" && uom.isReference)?.id ?? "";
  const methods = useZodForm(productSchema, { defaultValues: toProductValues(product, defaultUomId) });
  const showError = useActionError(methods.setError);

  // Primero los datos; la galería va después porque necesita el id del producto
  const save = async (values: Values) => {
    const res = product
      ? await updateProduct(product.id, toProductInput(values))
      : await createProduct(toProductInput(values));
    const id = product?.id ?? res.data?.id;
    if (!res.success || !id) return { res, gallery: null };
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
    if (isCreate) setTab("general");
    if (isCreate) router.push(res.data?.id ? productHref(res.data.id) : PRODUCTS_PATH);
    else router.refresh();
  };

  return (
    <FormLayout
      methods={methods}
      onSubmit={onSubmit}
      readMode={!isCreate}
      canEdit={canEdit}
      resetAfterSave={isCreate}
    >
      {/* Las pestañas van fuera de FormFields: funcionan en solo lectura */}
      <div role="tablist" className="tabs tabs-border mb-3 flex-nowrap overflow-x-auto">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tab whitespace-nowrap ${tab === id ? "tab-active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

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
            <FieldSelect<Values> name="type" label="Tipo *" options={PRODUCT_TYPES} />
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
          </FormGroup>
          <FormGroup>
            <FieldTags<Values> name="tags" label="Etiquetas" options={labels.tags} />
          </FormGroup>
        </div>

        <div className={tab === "uoms" ? "" : "hidden"}>
          <ProductUomsTab uoms={uoms} />
        </div>

        <div className={tab === "prices" ? "" : "hidden"}>
          <ProductPricesTab uoms={uoms} />
        </div>

        <div className={tab === "accounting" ? "" : "hidden"}>
          <FormGroup md={2}>
            <FieldSelect<Values>
              name="invoicePolicy"
              label="Política de facturación *"
              options={INVOICE_POLICIES}
              hint="Ordenadas: se factura lo pedido. Entregadas: solo lo que ya se surtió"
            />
            <FieldText<Values>
              name="satProductKey"
              label="Clave de producto SAT"
              inputMode="numeric"
              maxLength={8}
              hint="c_ClaveProdServ, 8 dígitos. Se usará al facturar"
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
