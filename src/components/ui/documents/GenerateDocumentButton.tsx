"use client";

import { Download, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import IconLabel from "@/components/ui/IconLabel";
import { FieldInput } from "@/components/settings/documentDesigner/FieldsEditor";
import FormDialog from "@/components/ui/modal/FormDialog";
import { withLoading } from "@/components/ui/modal/modal";
import { GENERATE_PATH, type DocumentSource, type IAvailableDocument } from "@/lib/documentDesigner/interface";
import { requestPdf } from "@/lib/documentDesigner/requestPdf";

const initialValues = (document: IAvailableDocument) => Object.fromEntries(document.fields.map((field) => [field.key, field.value]));

function GenerateDialog({ source, id, documents, onClose }: { source: DocumentSource; id: string; documents: IAvailableDocument[]; onClose: () => void }) {
  const [selected, setSelected] = useState(documents[0]);
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(documents[0]));
  const [error, setError] = useState("");
  const [pdf, setPdf] = useState<{ url: string; name: string } | null>(null);
  useEffect(() => (pdf ? () => URL.revokeObjectURL(pdf.url) : undefined), [pdf]);

  const generate = async () => {
    const missing = selected.fields.find((field) => field.required && !values[field.key]?.trim());
    if (missing) return setError(`Escribe ${missing.label}.`);
    setError("");
    const result = await withLoading(requestPdf(GENERATE_PATH, { source, id, templateId: selected.id, values }), "Generando documento...");
    if ("error" in result) return setError(result.error);
    setPdf({ url: URL.createObjectURL(result.blob), name: selected.name });
  };

  return (
    <FormDialog title={pdf ? pdf.name : "Generar documento"} wide={pdf ? "xl" : false} onClose={onClose}>
      {pdf ? (
        <iframe title={pdf.name} src={pdf.url} className="border-base-300 rounded-box h-[70vh] w-full border bg-white" />
      ) : (
        <div className="flex flex-col gap-3 text-sm">
          <label className="flex flex-col gap-1">
            <span className="font-medium"><IconLabel>Documento</IconLabel></span>
            <select
              className="select select-sm w-full"
              value={selected.id}
              onChange={(event) => {
                const next = documents.find((item) => item.id === event.target.value)!;
                setSelected(next);
                setValues(initialValues(next));
                setError("");
              }}
            >
              {documents.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {selected.fields.map((field) => (
            <label key={`${selected.id}-${field.key}`} className="flex flex-col gap-1">
              <span className="font-medium">
                {field.label}
                {field.required ? " *" : ""}
              </span>
              <FieldInput field={field} value={values[field.key] ?? ""} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} />
            </label>
          ))}
          <p className="text-base-content/60 text-xs">Lo demás sale de los datos guardados en la ficha. Un dato vacío deja una raya para llenarlo a mano.</p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-error mt-3 text-sm">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        {pdf ? (
          <>
            <button type="button" className="btn btn-sm" onClick={() => setPdf(null)}>
              Regresar
            </button>
            <a className="btn btn-primary btn-sm" href={pdf.url} download={`${pdf.name.replace(/[^\p{L}\p{N} ._-]+/gu, "")}.pdf`}>
              <Download className="size-4" aria-hidden="true" /> Descargar
            </a>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={generate}>
              Generar
            </button>
          </>
        )}
      </div>
    </FormDialog>
  );
}

export default function GenerateDocumentButton({ source, id, documents }: { source: DocumentSource; id: string; documents: IAvailableDocument[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>
        <FileText className="size-4" aria-hidden="true" />
        Generar documento
      </button>
      {open && <GenerateDialog source={source} id={id} documents={documents} onClose={() => setOpen(false)} />}
    </>
  );
}
