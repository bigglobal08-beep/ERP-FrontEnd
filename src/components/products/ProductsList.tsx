"use client";

import { Package, Wrench } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { listHref } from "@/lib/listParams";
import { newProductHref, PRODUCTS_PATH } from "@/lib/products/routes";
import ListToolbar from "@/components/ui/list/ListToolbar";
import Pagination from "@/components/ui/list/Pagination";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { productTypeLabel, type IProduct } from "@/lib/products/interface";
import { priceWithTaxes, type ITax } from "@/lib/taxes/interface";
import type { IUom } from "@/lib/uoms/interface";


const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

const classification = ({ brand, category }: IProduct) =>
  [brand, category].filter(Boolean).join(" · ") || "Sin marca ni categoría";

export default function ProductsList({
  products,
  total,
  page,
  limit,
  view,
  canCreate,
  uoms,
  taxes,
}: {
  products: IProduct[];
  total: number;
  page: number;
  limit: number;
  view: "cards" | "table";
  canCreate: boolean;
  // Catálogo de unidades, para mostrar la unidad base de cada producto
  uoms: IUom[];
  // Catálogo de impuestos, para el precio con impuestos de venta
  taxes: ITax[];
}) {
  const taxById = new Map(taxes.map((tax) => [tax.id, tax]));
  // La ficha se abre con los filtros de la lista: el paginador ‹ › y el regreso los respetan
  const searchParams = useSearchParams();
  const detailHref = (id: string) => listHref(PRODUCTS_PATH, searchParams, { id });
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
    <>
      <PageTitle title="Productos" />
      <ListToolbar showViewToggle createLabel="Nuevo" createHref={canCreate ? newProductHref : undefined} />

      {!products.length ? (
        <StateMessage message="No se encontraron productos." />
      ) : view === "table" ? (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Estatus</th>
                <th>SKU</th>
                <th>Tipo</th>
                <th>UdM</th>
                <th className="text-right">Precio de venta</th>
                <th className="text-right">Con impuestos</th>
                <th>Marca</th>
                <th>Familia</th>
                <th>Categoría</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-base-200">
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
                  <td className="text-right whitespace-nowrap">{salePriceWithTaxes(product) ?? "-"}</td>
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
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
                  {price && <p className="text-base-content/60 text-xs">{salePriceWithTaxes(product)} con impuestos</p>}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Pagination page={page} limit={limit} total={total} />
    </>
  );
}
