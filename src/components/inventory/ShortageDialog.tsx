"use client";

import { useState } from "react";
import FormDialog from "@/components/ui/modal/FormDialog";

export type ShortageLine = { lineId: string; productName: string; requested: number; available: number };
export type ShortageChoice = { shortage: "backorder" | "close"; shortageReason: string | null };

/**
 * Traspaso sin existencia suficiente: muestra lo pedido contra lo disponible por renglón y deja elegir entre
 * enviar lo disponible y dejar pendiente lo que falta (traspaso nuevo ligado), cerrar el faltante (con motivo, si
 * se permite) o no enviar (cerrar el diálogo).
 */
export default function ShortageDialog({
  lines,
  defaultChoice,
  canClose,
  sending,
  onSubmit,
  onClose,
}: {
  lines: ShortageLine[];
  defaultChoice: "backorder" | "close";
  canClose: boolean;
  // Texto del botón: "Enviar" o "Aplicar traspaso"
  sending: string;
  onSubmit: (choice: ShortageChoice) => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState<"backorder" | "close">(canClose ? defaultChoice : "backorder");
  const [reason, setReason] = useState("");
  const short = lines.filter((line) => line.available < line.requested);
  const nothing = lines.every((line) => line.available <= 0);

  return (
    <FormDialog title="No alcanza la existencia" onClose={onClose} wide>
      <p className="mb-3 text-sm">
        En {short.length} {short.length === 1 ? "renglón" : "renglones"} no hay lo que se pide en el almacén de origen.
      </p>
      <div className="border-base-300 rounded-box mb-4 overflow-x-auto border">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="text-right">Pedido</th>
              <th className="text-right">Disponible</th>
              <th className="text-right">Se envía</th>
              <th className="text-right">Falta</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const sent = Math.min(line.available, line.requested);
              const missing = line.requested - sent;
              return (
                <tr key={line.lineId}>
                  <td>{line.productName}</td>
                  <td className="text-right tabular-nums">{line.requested}</td>
                  <td className="text-right tabular-nums">{line.available}</td>
                  <td className="text-right tabular-nums">{sent}</td>
                  <td className={`text-right tabular-nums ${missing > 0 ? "text-error font-semibold" : ""}`}>{missing > 0 ? missing : "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {nothing ? (
        <p className="text-error mb-4 text-sm">No hay existencia de ningún renglón: no hay nada que enviar.</p>
      ) : (
        <div className="mb-4 flex flex-col gap-2">
          <label className="flex items-start gap-2">
            <input type="radio" className="radio radio-sm mt-0.5" checked={choice === "backorder"} onChange={() => setChoice("backorder")} />
            <span className="text-sm">
              <span className="font-medium">Enviar lo disponible y dejar pendiente lo que falta</span>
              <span className="text-base-content/60 block text-xs">Se crea un traspaso nuevo, confirmado y con su folio, ligado a este, para enviarlo cuando haya existencia.</span>
            </span>
          </label>
          {canClose && (
            <label className="flex items-start gap-2">
              <input type="radio" className="radio radio-sm mt-0.5" checked={choice === "close"} onChange={() => setChoice("close")} />
              <span className="text-sm">
                <span className="font-medium">Enviar lo disponible y cerrar el faltante</span>
                <span className="text-base-content/60 block text-xs">Lo que falta ya no se envía. Queda registrado lo pedido contra lo enviado.</span>
              </span>
            </label>
          )}
          {choice === "close" && (
            <textarea
              className="textarea textarea-sm w-full"
              rows={2}
              maxLength={300}
              placeholder="Motivo para cerrar el faltante (obligatorio)"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          )}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          No enviar
        </button>
        {!nothing && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={choice === "close" && reason.trim().length < 3}
            onClick={() => onSubmit({ shortage: choice, shortageReason: choice === "close" ? reason.trim() : null })}
          >
            {sending}
          </button>
        )}
      </div>
    </FormDialog>
  );
}
