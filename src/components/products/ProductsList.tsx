"use client";

import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import { Package, Wrench } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { listHref } from "@/lib/listParams";
import { newProductHref, PRODUCTS_PATH } from "@/lib/products/routes";
import ListToolbar from "@/components/ui/list/ListToolbar";
import { PendingSwap } from "@/components/ui/navigation/PendingNavigation";
import { CardsSkeleton, TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import SelectionBar from "@/components/ui/list/SelectionBar";
import SortableHeader from "@/components/ui/list/SortableHeader";
import useListSelection from "@/components/ui/list/useListSelection";
import { PRODUCT_FILTER_GROUPS } from "@/lib/products/filters";
import ProductsActions from "./ProductsActions";
import Pagination from "@/components/ui/list/Pagination";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import ProductStock from "./ProductStock";
import StatusBadge from "@/components/ui/StatusBadge";
import { productTypeLabel, type IProduct } from "@/lib/products/interface";
import { priceWithTaxes, type ITax } from "@/lib/taxes/interface";
import type { IUom } from "@/lib/uoms/interface";


// Columnas de las tarjetas (las comparte su skeleton)
const CARDS_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const classification = ({ brand, category }: IProduct) =>
  [brand, category].filter(Boolean).join(" · ") || "Sin marca ni categoría";

export default function ProductsList({
  products,
  total,
  page,
  limit,
  view,
  access,
  uoms,
  taxes,
}: {
  products: IProduct[];
  total: number;
  page: number;
  limit: number;
  view: "cards" | "table";
  // Permisos del usuario en Productos: alta, importar, archivar y eliminar
  access: IModuleAccess;
  // Catálogo de unidades, para mostrar la unidad base de cada producto
  uoms: IUom[];
  // Catálogo de impuestos, para el precio con impuestos de venta
  taxes: ITax[];
}) {
  // Existencias: columnas solo si llegan (Inventario contratado y el usuario las ve)
  const showStock = products.some((product) => product.stock);
  const taxById = new Map(taxes.map((tax) => [tax.id, tax]));
  // La ficha se abre con los filtros de la lista: el paginador ‹ › y el regreso los respetan
  const searchParams = useSearchParams();
  const detailHref = (id: string) => listHref(PRODUCTS_PATH, searchParams, { id });
  // Checks de la tabla: la selección se limpia al cambiar de página o de filtros (cambiar de vista no cuenta)
  const resetParams = new URLSearchParams(searchParams.toString());
  resetParams.delete("view");
  const selection = useListSelection(
    products.map((product) => product.id),
    total,
    resetParams.toString(),
  );
  const byId = new Map(uoms.map((uom) => [uom.id, uom]));
  // Los productos creados antes de las unidades no tienen base: el back les pone Pieza al guardarlos
  const fallback = uoms.find((uom) => uom.category === "unit" && uom.isReference);
  const baseUom = (product: IProduct) => (product.baseUomId ? byId.get(product.baseUomId) : fallback);
  // Precio de venta mostrado: el primer renglón de pricelist (sin IVA)
  const salePrice = (product: IProduct) => {
    const first = product.pricelist?.[0];
    if (!first) return null;
    const uom = baseUom(product);
    return `${money.format(first.fixedPrice)}${uom ? ` / ${uom.abbreviation}` : ""}`;
  };
  // Sin permiso de ver los impuestos no se calcula: llegan vacíos y el precio parecería ya incluirlos
  const showWithTaxes = access.fields.saleTaxIds !== "hidden";
  // Con los impuestos de venta del producto (de referencia); null si no tiene precio
  const salePriceWithTaxes = (product: IProduct) => {
    const first = product.pricelist?.[0];
    if (!first) return null;
    const productTaxes = (product.saleTaxIds ?? []).map((id) => taxById.get(id)).filter((tax): tax is ITax => !!tax);
    return money.format(priceWithTaxes(first.fixedPrice, productTaxes));
  };
  const uomText = (product: IProduct) => {
    const uom = baseUom(product);
    return uom ? `${uom.name} (${uom.abbreviation})` : "-";
  };

  return (
    <ListLayout>
      <PageTitle title="Productos" />
      <ListToolbar
        showViewToggle
        createLabel="Nuevo"
        createHref={access.create ? newProductHref : undefined}
        filterGroups={PRODUCT_FILTER_GROUPS}
        searchPlaceholder="Buscar por SKU, nombre, marca, categoría o etiqueta..."
        actions={<ProductsActions view={view} access={access} selection={selection} products={products} />}
      />

      {/* Mientras llega una búsqueda, filtro, orden o página: skeleton de la vista actual */}
      <ListBody>
      <PendingSwap
        skeleton={view === "table" ? <TableSkeleton columns={10} checkbox /> : <CardsSkeleton gridClassName={CARDS_GRID} />}
      >
      {!products.length ? (
        <StateMessage message="No se encontraron productos." />
      ) : view === "table" ? (
        <div className={TABLE_WRAPPER}>
          <SelectionBar selection={selection} noun="productos" />
          <table className="table table-sm">
            <thead className={STICKY_HEAD}>
              <tr>
                <th className="w-8">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    aria-label="Seleccionar la página"
                    checked={selection.allOnPage}
                    ref={(input) => {
                      if (input) input.indeterminate = selection.someOnPage;
                    }}
                    onChange={selection.togglePage}
                  />
                </th>
                <SortableHeader field="name" label="Nombre" />
                <SortableHeader field="active" label="Estatus" />
                <SortableHeader field="sku" label="SKU" />
                <SortableHeader field="type" label="Tipo" />
                {/* UdM y con impuestos dependen de otros catálogos: no se ordenan aquí (se trabajan exportando) */}
                <th>UdM</th>
                <SortableHeader field="price" label="Precio de venta" className="text-right" align="right" />
                {showWithTaxes && <th className="text-right">Con impuestos</th>}
                {/* Existencia disponible (sin columna si el usuario no la ve o no hay Inventario) */}
                {showStock && <th className="text-right">Sucursal</th>}
                {showStock && <th className="text-right">Global</th>}
                <SortableHeader field="brand" label="Marca" />
                <SortableHeader field="family" label="Familia" />
                <SortableHeader field="category" label="Categoría" />
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className={`hover:bg-base-200 ${selection.isSelected(product.id) ? "bg-base-200" : ""}`}>
                  <td>
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      aria-label={`Seleccionar ${product.name}`}
                      checked={selection.allMatching || selection.isSelected(product.id)}
                      onChange={() => selection.toggle(product.id)}
                    />
                  </td>
                  <td className="font-medium">
                    <Link href={detailHref(product.id)} className="link link-hover">
                      {product.name}
                    </Link>
                  </td>
                  <td><StatusBadge active={product.active} /></td>
                  <td className="whitespace-nowrap">{product.sku || "-"}</td>
                  <td>{productTypeLabel(product.type)}</td>
                  <td className="whitespace-nowrap">{uomText(product)}</td>
                  <td className="text-right whitespace-nowrap">{salePrice(product) ?? "-"}</td>
                  {showWithTaxes && <td className="text-right whitespace-nowrap">{salePriceWithTaxes(product) ?? "-"}</td>}
                  {showStock && (
                    <td className={`text-right tabular-nums ${product.stock && (product.stock.branch ?? 0) <= 0 ? "text-error" : ""}`}>
                      {product.type === "service" || product.stock?.branch == null ? "-" : product.stock.branch}
                    </td>
                  )}
                  {showStock && (
                    <td className={`text-right tabular-nums ${product.stock && product.stock.global <= 0 ? "text-error" : ""}`}>
                      {product.type === "service" || !product.stock ? "-" : product.stock.global}
                    </td>
                  )}
                  <td>{product.brand || "-"}</td>
                  <td className="max-w-48 truncate">{product.family || "-"}</td>
                  <td className="max-w-64 truncate">{product.category || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        // Tarjetas compactas: la imagen arriba y los datos abajo; más columnas mientras más ancha la pantalla
        <div className={CARDS_GRID}>
          {products.map((product) => {
            const Icon = product.type === "service" ? Wrench : Package;
            const price = salePrice(product);
            return (
              <Link
                key={product.id}
                href={detailHref(product.id)}
                className="card card-border bg-base-100 group overflow-hidden shadow-sm transition-shadow hover:shadow-md"
              >
                <figure className="bg-base-200 aspect-square">
                  {product.images[0]?.url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- URL firmada de R2 que caduca; next/image no aporta aquí
                    <img src={product.images[0].url} alt={product.name} className="size-full object-cover" />
                  ) : (
                    <Icon className="text-base-content/30 size-10" aria-hidden="true" />
                  )}
                </figure>
                <div className="card-body min-w-0 gap-1 p-3">
                  <div className="flex flex-wrap items-center gap-1">
                    <StatusBadge active={product.active} />
                    {baseUom(product) && (
                      <span className="badge badge-ghost badge-xs" title="Unidad base">
                        {baseUom(product)!.abbreviation}
                      </span>
                    )}
                  </div>
                  {product.sku && <span className="text-base-content/60 truncate text-xs">{product.sku}</span>}
                  <h2 className="line-clamp-2 text-sm leading-snug font-semibold group-hover:underline" title={product.name}>
                    {product.name}
                  </h2>
                  <p className="text-base-content/60 truncate text-xs" title={classification(product)}>
                    {classification(product)}
                  </p>
                  <p className="mt-auto pt-1 text-sm font-semibold">
                    {price ?? <span className="text-base-content/50 font-normal">Sin precio</span>}
                  </p>
                  {price && <p className="text-base-content/60 text-xs">{showWithTaxes ? `${salePriceWithTaxes(product)} con impuestos` : "Más impuestos"}</p>}
                  {product.type !== "service" && <ProductStock stock={product.stock} uom={baseUom(product)?.abbreviation} compact />}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      </PendingSwap>
      </ListBody>

      <Pagination page={page} limit={limit} total={total} />
    </ListLayout>
  );
}
