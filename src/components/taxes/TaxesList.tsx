"use client";

import ListLayout, { ListBody, STICKY_HEAD, TABLE_WRAPPER } from "@/components/ui/list/ListLayout";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import ListToolbar from "@/components/ui/list/ListToolbar";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import { listHref } from "@/lib/listParams";
import { satTaxLabel, taxKindLabel, taxRateText, type ITax } from "@/lib/taxes/interface";
import { newTaxHref, TAXES_PATH } from "@/lib/taxes/routes";

/** Catálogo de impuestos (es chico: sin paginar). */
export default function TaxesList({ taxes, canCreate }: { taxes: ITax[]; canCreate: boolean }) {
  // La ficha se abre con los filtros de la lista: el paginador ‹ › y el regreso los respetan
  const searchParams = useSearchParams();

  return (
    <ListLayout>
      <PageTitle title="Impuestos" />
      <ListToolbar createLabel="Nuevo" createHref={canCreate ? newTaxHref : undefined} />

      <ListBody>
      {!taxes.length ? (
        <StateMessage message="No se encontraron impuestos." />
      ) : (
        <div className={TABLE_WRAPPER}>
          <table className="table table-sm">
            <thead className={STICKY_HEAD}>
              <tr>
                <th>Nombre</th>
                <th>Impuesto SAT</th>
                <th>Tipo</th>
                <th>Factor</th>
                <th className="text-right">Tasa o cuota</th>
                <th>Estatus</th>
              </tr>
            </thead>
            <tbody>
              {taxes.map((tax) => (
                <tr key={tax.id} className="hover:bg-base-200">
                  <td className="font-medium">
                    <Link href={listHref(TAXES_PATH, searchParams, { id: tax.id })} className="link link-hover">
                      {tax.name}
                    </Link>
                  </td>
                  <td>{satTaxLabel(tax.satTax)}</td>
                  <td>{taxKindLabel(tax.kind)}</td>
                  <td>{tax.factorType}</td>
                  <td className="text-right whitespace-nowrap">{taxRateText(tax)}</td>
                  <td><StatusBadge active={tax.active} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </ListBody>
    </ListLayout>
  );
}
