"use client";

import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchLabelFormats } from "@/app/actions/documentCanvas-actions";
import FormDialog from "@/components/ui/modal/FormDialog";
import { withLoading } from "@/components/ui/modal/modal";
import type { IPdfFormat, LabelFormat } from "@/lib/documentCanvas/interface";
import { requestPdf } from "@/lib/documentDesigner/requestPdf";
import { LABELS_PRINT_PATH, MAX_LABELS, type LabelRow } from "@/lib/labels/interface";

/** Imprime etiquetas de productos o ubicaciones: cuántas de cada una y con qué diseño. 0 = no imprimir ésa. */
export default function LabelPrintDialog({ type, rows, onClose }: { type: LabelFormat; rows: LabelRow[]; onClose: () => void }) {
  const [copies, setCopies] = useState(() => rows.map((row) => row.copies));
  const [formats, setFormats] = useState<IPdfFormat[]>([]);
  const [format, setFormat] = useState("");
  const [each, setEach] = useState("1");
  const [error, setError] = useState("");
  const [pdf, setPdf] = useState<string | null>(null);
  const total = copies.reduce((sum, value) => sum + value, 0);

  useEffect(() => {
    let active = true;
    void fetchLabelFormats(type).then((res) => {
      if (!active) return;
      if (!res.success || !res.data) return setError(res.message);
      setFormats(res.data);
      setFormat(res.data.find((item) => item.isDefault)?.id ?? "");
    });
    return () => {
      active = false;
    };
  }, [type]);
  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf) : undefined), [pdf]);

  const amount = (value: string) => Math.min(MAX_LABELS, Math.max(0, Math.floor(Number(value) || 0)));
  const print = async () => {
    setError("");
    if (!total) return setError("Escribe cuántas etiquetas imprimir.");
    if (total > MAX_LABELS) return setError(`Son ${total} etiquetas: imprime hasta ${MAX_LABELS} a la vez.`);
    const items = rows.flatMap(({ id, lot, serial, expiry }, index) => (copies[index] ? [{ id, copies: copies[index], lot, serial, expiry }] : []));
    const result = await withLoading(requestPdf(LABELS_PRINT_PATH, { type, ...(format && { format }), items }), "Generando etiquetas...");
    if ("error" in result) return setError(result.error);
    setPdf(URL.createObjectURL(result.blob));
  };

  if (pdf) {
    return (
      <FormDialog title={`Etiquetas (${total})`} wide onClose={onClose}>
        <p className="text-base-content/70 mb-2 text-sm">Imprime con el botón de la vista, al 100 % y con el papel del tamaño de la etiqueta.</p>
        <iframe title="Etiquetas para imprimir" src={pdf} className="border-base-300 rounded-box h-[60vh] w-full border bg-white" />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={() => setPdf(null)}>
            Regresar
          </button>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </FormDialog>
    );
  }
  return (
    <FormDialog title="Imprimir etiquetas" wide onClose={onClose}>
      <div className="flex flex-col gap-3 text-sm">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-48 flex-1 flex-col gap-1">
            <span className="font-medium">Diseño</span>
            <select className="select select-sm w-full" value={format} onChange={(event) => setFormat(event.target.value)}>
              {!formats.length && <option value="">Cargando...</option>}
              {formats.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {rows.length > 1 && (
            <div className="flex items-end gap-1">
              <label className="flex flex-col gap-1">
                <span className="font-medium">Copias de cada una</span>
                <input type="number" min={0} max={MAX_LABELS} className="input input-sm w-28" value={each} onChange={(event) => setEach(event.target.value)} />
              </label>
              <button type="button" className="btn btn-sm" onClick={() => setCopies(rows.map(() => amount(each)))}>
                Aplicar a todas
              </button>
            </div>
          )}
        </div>
        <div className="border-base-300 rounded-box max-h-[45vh] overflow-y-auto border">
          <table className="table table-sm">
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.id}-${row.lot ?? ""}-${row.serial ?? ""}-${index}`}>
                  <td>
                    {row.name}
                    {row.detail && <span className="text-base-content/60 block text-xs">{row.detail}</span>}
                  </td>
                  <td className="w-28">
                    <input
                      type="number"
                      min={0}
                      max={MAX_LABELS}
                      aria-label={`Etiquetas de ${row.name}`}
                      className="input input-sm w-24 text-right"
                      value={copies[index]}
                      onChange={(event) => setCopies(copies.map((value, position) => (position === index ? amount(event.target.value) : value)))}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {error && (
          <p role="alert" className="text-error">
            {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-2">
          <span className="text-base-content/70 mr-auto">Total: {total}</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={print}>
            <Printer className="size-4" aria-hidden="true" /> Generar
          </button>
        </div>
      </div>
    </FormDialog>
  );
}
