import { Suspense } from "react";
import { fetchAvailableDocuments } from "@/app/actions/documentDesigner-actions";
import type { DocumentSource } from "@/lib/documentDesigner/interface";
import GenerateDocumentButton from "./GenerateDocumentButton";

async function Available({ source, id }: { source: DocumentSource; id: string }) {
  const res = await fetchAvailableDocuments(source);
  return res.success && res.data?.length ? <GenerateDocumentButton source={source} id={id} documents={res.data} /> : null;
}

/** «Generar documento» en una ficha: aparece si la empresa tiene documentos propios para ella. No detiene la página. */
export default function DocumentGenerator({ source, id }: { source: DocumentSource; id: string }) {
  return (
    <Suspense fallback={null}>
      <Available source={source} id={id} />
    </Suspense>
  );
}
