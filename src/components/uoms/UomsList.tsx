"use client";

import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { listHref } from "@/lib/listParams";
import { newUomHref, UOMS_PATH } from "@/lib/uoms/routes";
import ListToolbar from "@/components/ui/list/ListToolbar";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { UOM_CATEGORIES, uomEquivalence, type IUom, type UomReferences } from "@/lib/uoms/interface";


/** Catálogo de unidades agrupado por categoría (es chico: sin paginar). */
export default function UomsList({
  uoms,
  references,
  canCreate,
}: {
  uoms: IUom[];
  references: UomReferences;
  canCreate: boolean;
}) {
  // La ficha se abre con los filtros de la lista: el paginador ‹ › y el regreso los respetan
  const searchParams = useSearchParams();
  const groups = UOM_CATEGORIES.map((category) => ({
    ...category,
    items: uoms.filter((uom) => uom.category === category.value),
  })).filter((group) => group.items.length);

  return (
    <ListLayout>
      <PageTitle title="Unidades de medida" />
      <ListToolbar createLabel="Nueva" createHref={canCreate ? newUomHref : undefined} />

      <ListBody>
      {!groups.length ? (
        <StateMessage message="No se encontraron unidades." />
      ) : (
        <div className={TABLE_WRAPPER}>
          <table className="table table-sm">
            <thead className={STICKY_HEAD}>
              <tr>
                <th>Nombre</th>
                <th>Abreviatura</th>
                <th>Equivalencia</th>
                <th>Clave SAT</th>
                <th>Decimales</th>
                <th>Estatus</th>
              </tr>
            </thead>
            {groups.map((group) => (
              <tbody key={group.value}>
                <tr>
                  <th colSpan={6} className="bg-base-200 text-xs tracking-wide uppercase">
                    {group.label}
                  </th>
                </tr>
                {group.items.map((uom) => (
                  <tr key={uom.id} className="hover:bg-base-200">
                    <td className="font-medium">
                      <Link href={listHref(UOMS_PATH, searchParams, { id: uom.id })} className="link link-hover">
                        {uom.name}
                      </Link>
                      {uom.isReference && <span className="badge badge-neutral badge-xs ml-2">Referencia</span>}
                    </td>
                    <td>{uom.abbreviation}</td>
                    <td className="text-base-content/70 whitespace-nowrap">{uomEquivalence(uom, references)}</td>
                    <td>{uom.satUnitKey}</td>
                    <td>{uom.decimals}</td>
                    <td><StatusBadge active={uom.active} feminine /></td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
      </ListBody>
    </ListLayout>
  );
}
