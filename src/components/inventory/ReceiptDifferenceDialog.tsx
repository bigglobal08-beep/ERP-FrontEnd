"use client";

import { useState } from "react";
import FormDialog from "@/components/ui/modal/FormDialog";

export type ReceiptDifferenceLine = { lineId: string; productName: string; shipped: number; received: number };
export type ReceiptDifferenceChoice = { difference: "transit" | "close"; differenceReason: string | null };

/**
 * Recepción de un traspaso en la que no llegó todo: muestra lo enviado contra lo recibido por renglón y deja elegir
 * si lo que falta sigue en tránsito (traspaso nuevo ligado, Por recibir) o se cierra como faltante (merma, con
 * motivo, si se permite). Cerrar el diálogo no recibe nada.
 */
export default function ReceiptDifferenceDialog({
  lines,
  canClose,
  onSubmit,
  onClose,
}: {
  lines: ReceiptDifferenceLine[];
  canClose: boolean;
  onSubmit: (choice: ReceiptDifferenceChoice) => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState<"transit" | "close">("transit");
  const [reason, setReason] = useState("");
  const short = lines.filter((line) => line.received < line.shipped);
  const nothing = lines.every((line) => line.received <= 0);

  return (
    <FormDialog title="No llegó todo" onClose={onClose} wide>
      <p className="mb-3 text-sm">
        En {short.length} {short.length === 1 ? "renglón" : "renglones"} se recibe menos de lo que se envió.
      </p>
      <div className="border-base-300 rounded-box mb-4 overflow-x-auto border">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="text-right">Enviado</th>
              <th className="text-right">Recibido</th>
              <th className="text-right">Falta</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const missing = line.shipped - line.received;
              return (
                <tr key={line.lineId}>
                  <td>{line.productName}</td>
                  <td className="text-right tabular-nums">{line.shipped}</td>
                  <td className="text-right tabular-nums">{line.received}</td>
                  <td className={`text-right tabular-nums ${missing > 0 ? "text-error font-semibold" : ""}`}>{missing > 0 ? missing : "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mb-4 flex flex-col gap-2">
        {!nothing && (
          <label className="flex items-start gap-2">
            <input type="radio" className="radio radio-sm mt-0.5" checked={choice === "transit"} onChange={() => setChoice("transit")} />
            <span className="text-sm">
              <span className="font-medium">Recibir lo que llegó y dejar en tránsito lo que falta</span>
              <span className="text-base-content/60 block text-xs">
                Se crea un traspaso nuevo, en tránsito y con su folio, ligado a este, para recibirlo cuando llegue.
              </span>
            </span>
          </label>
        )}
        {canClose && (
          <label className="flex items-start gap-2">
            <input type="radio" className="radio radio-sm mt-0.5" checked={choice === "close" || nothing} onChange={() => setChoice("close")} />
            <span className="text-sm">
              <span className="font-medium">Recibir lo que llegó y cerrar lo que falta como faltante</span>
              <span className="text-base-content/60 block text-xs">Lo que no llegó sale del tránsito como merma, al costo promedio.</span>
            </span>
          </label>
        )}
        {nothing && !canClose && <p className="text-error text-sm">No se recibe nada: el traspaso sigue en tránsito.</p>}
        {(choice === "close" || nothing) && canClose && (
          <textarea
            className="textarea textarea-sm w-full"
            rows={2}
            maxLength={300}
            placeholder="Motivo para cerrar lo que no llegó (obligatorio)"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
      </div>

      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          No recibir
        </button>
        {(!nothing || canClose) && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={(choice === "close" || nothing) && reason.trim().length < 3}
            onClick={() => {
              const difference = nothing ? "close" : choice;
              onSubmit({ difference, differenceReason: difference === "close" ? reason.trim() : null });
            }}
          >
            Recibir
          </button>
        )}
      </div>
    </FormDialog>
  );
}
