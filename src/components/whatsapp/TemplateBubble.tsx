import { FileText } from "lucide-react";

/** Vista previa de una plantilla, como se vería en el chat. */
export default function TemplateBubble({ text, footer, document }: { text: string; footer: string | null; document: boolean }) {
  return (
    <div className="bg-base-200 rounded-box p-4">
      <div className="bg-base-100 max-w-sm rounded-lg p-3 text-sm shadow-sm">
        {document && (
          <div className="bg-base-200 mb-2 flex items-center gap-2 rounded p-2">
            <FileText className="text-error size-5 shrink-0" aria-hidden="true" />
            <span className="font-medium">Documento.pdf</span>
          </div>
        )}
        <p className="break-words whitespace-pre-wrap">{text || "Aquí se ve el mensaje."}</p>
        {footer && <p className="text-base-content/60 mt-2 text-xs break-words">{footer}</p>}
      </div>
    </div>
  );
}
