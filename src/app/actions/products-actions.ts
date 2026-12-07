"use server";

import { apiRequest, listQuery, pathId, runAction } from "@/lib/api";
import type { ActionResponse, ListArgs } from "@/lib/definitions";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  PRODUCT_IMAGE_TYPES,
  type IProduct,
  type ProductInput,
  type ProductLabels,
} from "@/lib/products/interface";

// Productos de la empresa de la sesión (cookie de empresa en apiRequest). El back exige el módulo "products"
// y, por ahora, que quien crea o edita sea el dueño.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/products", type: "layout" } as const;

export async function fetchProducts(args: ListArgs = {}) {
  return runAction(() => apiRequest<IProduct[]>("GET", "/tenant/products", { query: listQuery(args) }));
}

export async function findProductById(id: string) {
  return runAction(() => apiRequest<IProduct>("GET", `/tenant/products/${pathId(id)}`));
}

export async function createProduct(data: ProductInput) {
  return runAction(() => apiRequest<IProduct>("POST", "/tenant/products", { body: { ...data } }), revalidate);
}

export async function updateProduct(id: string, data: ProductInput) {
  return runAction(
    () => apiRequest<IProduct>("PATCH", `/tenant/products/${pathId(id)}`, { body: { ...data } }),
    revalidate,
  );
}

// Agrega una imagen al final de la galería (FormData con "image"); dataExtra.imageId es su id
export async function addProductImage(id: string, formData: FormData): Promise<ActionResponse<IProduct>> {
  const file = formData.get("image");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la imagen" };
  if (!PRODUCT_IMAGE_TYPES.includes(file.type)) {
    return { success: false, status: 415, message: "La imagen debe ser JPG, PNG o WebP" };
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) return { success: false, status: 413, message: "La imagen pesa más de 2 MB" };

  const data = await file.arrayBuffer();
  return runAction(
    () =>
      apiRequest<IProduct>("POST", `/tenant/products/${pathId(id)}/images`, {
        file: { data, contentType: file.type, name: file.name },
      }),
    revalidate,
  );
}

// Deja la galería con esas imágenes y en ese orden; las que no vienen se borran del producto y del bucket
export async function setProductImages(id: string, ids: string[]) {
  return runAction(
    () => apiRequest<IProduct>("PUT", `/tenant/products/${pathId(id)}/images`, { body: { ids } }),
    revalidate,
  );
}

// Anterior y siguiente del producto en la lista, con los mismos filtros (paginador de la ficha)
export async function fetchProductNeighbors(id: string, args: ListArgs = {}) {
  return runAction(() =>
    apiRequest<{ position: number; total: number; previousId: string | null; nextId: string | null }>(
      "GET",
      `/tenant/products/${pathId(id)}/neighbors`,
      { query: { search: args.search, active: args.active } },
    ),
  );
}

// Sugerencias del formulario. Si alguna lista falla se regresa vacía: el usuario puede escribir el valor
export async function fetchProductLabels(): Promise<ProductLabels> {
  const load = async (label: keyof ProductLabels) => {
    const res = await runAction(() => apiRequest<string[]>("GET", `/tenant/products/${label}`));
    return res.success ? (res.data ?? []) : [];
  };
  const [brands, categories, tags, families] = await Promise.all([load("brands"), load("categories"), load("tags"), load("families")]);
  return { brands, categories, tags, families };
}
