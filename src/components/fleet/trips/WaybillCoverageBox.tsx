import { FileCheck2, FileWarning, Truck } from "lucide-react";
import Link from "next/link";
import { fetchExitCoverage } from "@/app/actions/fleet-actions";
import { newTripWithCargoHref, TRIP_STATUS_LABELS, tripHref, waybillPdfHref, type TripCargoSource } from "@/lib/fleet/trips";

/**
 * Aviso de Carta Porte en Envíos y Traspasos (servidor): si la salida la exige, si ya está amparada y en qué viaje.
 * Sin el submódulo contratado o si no se exige y no va en un viaje, no muestra nada.
 */
export default async function WaybillCoverageBox({ source, id, canCreateTrip }: { source: TripCargoSource; id: string; canCreateTrip: boolean }) {
  const res = await fetchExitCoverage(source, id);
  const coverage = res.success ? res.data : null;
  if (!coverage || (!coverage.required && !coverage.trip && !coverage.covered)) return null;
  const what = source === "shipment" ? "El envío" : "El traspaso";
  if (coverage.covered && coverage.waybill) {
    return (
      <div role="status" className="alert alert-success alert-soft mb-4 text-sm">
        <FileCheck2 className="size-4" aria-hidden="true" />
        <span>
          Amparado por la Carta Porte <b>{coverage.waybill.folio}</b>
          {coverage.waybill.simulated && " (simulada, sin validez fiscal)"}
          {coverage.trip && (
            <>
              {" "}
              del viaje{" "}
              <Link href={tripHref(coverage.trip.id)} className="link">
                {coverage.trip.folio}
              </Link>
              {coverage.trip.driverName && ` · chofer ${coverage.trip.driverName}`}
            </>
          )}
          .{" "}
          <a href={waybillPdfHref(coverage.waybill.id)} target="_blank" rel="noreferrer" className="link">
            Ver PDF
          </a>
        </span>
      </div>
    );
  }
  const blocking = coverage.required && coverage.policy === "block";
  return (
    <div role="alert" className={`alert ${blocking ? "alert-warning" : "alert-info"} alert-soft mb-4 text-sm`}>
      {coverage.trip ? <Truck className="size-4" aria-hidden="true" /> : <FileWarning className="size-4" aria-hidden="true" />}
      <span>
        {coverage.trip ? (
          <>
            Va en el viaje{" "}
            <Link href={tripHref(coverage.trip.id)} className="link font-medium">
              {coverage.trip.folio}
            </Link>{" "}
            ({TRIP_STATUS_LABELS[coverage.trip.status].toLowerCase()}), sin Carta Porte timbrada todavía.
          </>
        ) : (
          <>{what} no va en ningún viaje.</>
        )}{" "}
        {coverage.required && (blocking ? "No podrá salir hasta que su Carta Porte esté timbrada." : "Puede salir, pero quedará registrado que salió sin Carta Porte.")}
        {!coverage.trip && canCreateTrip && (
          <>
            {" "}
            <Link href={newTripWithCargoHref(source, id)} className="link font-medium">
              Crear viaje desde {source === "shipment" ? "este envío" : "este traspaso"}
            </Link>
          </>
        )}
      </span>
    </div>
  );
}
