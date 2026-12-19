"use server";

import { apiRequest, listQuery, pathId, runAction } from "@/lib/api";
import type { ActionResponse, ListArgs } from "@/lib/definitions";
import { productFiltersQuery, type IProductFilters } from "@/lib/products/filters";
import type { IProductBlocked, ProductTarget } from "@/lib/products/interface";
import type { IProductPurchaseHistory, IProductSalesHistory } from "@/lib/products/history";
import { MAX_IMPORT_FILE_BYTES, XLSX_TYPE, type IImportSummary } from "@/lib/import/interface";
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

// args: página y límite. filters: búsqueda (?search=), estatus, tipo y selección
// order: "columna:asc|desc" (sin él, por nombre)
export async function fetchProducts(args: ListArgs = {}, filters: IProductFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<IProduct[]>("GET", "/tenant/products", {
      // filters va DESPUÉS: listQuery trae search y active aunque vengan vacíos, y no deben pisar los de filters
      query: { ...listQuery(args), ...productFiltersQuery(filters), order },
    }),
  );
}

export async function findProductById(id: string) {
  return runAction(() => apiRequest<IProduct>("GET", `/tenant/products/${pathId(id)}`));
}

// Existencia disponible por sucursal y almacén de toda la empresa (pestaña Inventario de la ficha)
export async function fetchProductStock(id: string) {
  return runAction(() =>
    apiRequest<{ branchId: string; branchName: string | null; warehouseId: string; warehouseCode: string; warehouseName: string; quantity: number }[]>(
      "GET",
      `/tenant/products/${pathId(id)}/stock`,
    ),
  );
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
export async function fetchProductNeighbors(id: string, filters: IProductFilters = {}, order?: string) {
  return runAction(() =>
    apiRequest<{ position: number; total: number; previousId: string | null; nextId: string | null }>(
      "GET",
      `/tenant/products/${pathId(id)}/neighbors`,
      { query: { ...productFiltersQuery(filters), order } },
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

// Importación por plantilla (FormData con "file", el .xlsx). review solo revisa y regresa el resumen;
// apply vuelve a revisar y, si no hay errores, guarda todo junto (con un error no guarda nada)
async function importProducts(formData: FormData, mode: "review" | "apply"): Promise<ActionResponse<IImportSummary>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "Elige el archivo de Excel" };
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { success: false, status: 415, message: "El archivo debe ser de Excel (.xlsx)" };
  }
  if (file.size > MAX_IMPORT_FILE_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 5 MB" };

  const data = await file.arrayBuffer();
  return runAction(
    () =>
      apiRequest<IImportSummary>("POST", "/tenant/products/import", {
        query: { mode },
        file: { data, contentType: XLSX_TYPE, name: file.name },
      }),
    mode === "apply" ? revalidate : undefined,
  );
}

export async function reviewProductsImport(formData: FormData) {
  return importProducts(formData, "review");
}

export async function applyProductsImport(formData: FormData) {
  return importProducts(formData, "apply");
}

// Eliminación definitiva: solo los que no se han usado en otros documentos; los demás regresan en blocked
// (con su motivo) para ofrecer archivarlos. Las imágenes se borran también del bucket
export async function deleteProducts(target: ProductTarget) {
  return runAction(
    () => apiRequest<{ deleted: number; blocked: IProductBlocked[] }>("POST", "/tenant/products/bulk-delete", { body: target }),
    revalidate,
  );
}

// Archivar (false) o reactivar (true) varios productos
export async function setProductsActive(target: ProductTarget, active: boolean) {
  return runAction(
    () => apiRequest<{ updated: number }>("POST", "/tenant/products/bulk-active", { body: { ...target, active } }),
    revalidate,
  );
}

/** Pestaña Compras de la ficha: por llegar y lo facturado por los proveedores. */
export async function fetchProductPurchaseHistory(id: string) {
  return runAction(() => apiRequest<IProductPurchaseHistory>("GET", `/tenant/products/${pathId(id)}/purchase-history`));
}

/** Pestaña Ventas de la ficha: por salir y los pedidos confirmados. */
export async function fetchProductSalesHistory(id: string) {
  return runAction(() => apiRequest<IProductSalesHistory>("GET", `/tenant/products/${pathId(id)}/sales-history`));
}
