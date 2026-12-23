import type { IWhatsappMessage } from "@/lib/whatsapp/interface";
import { whatsappDateTime } from "@/lib/whatsapp/rules";

/** Bitácora de envíos. ok = Meta aceptó el mensaje; no confirma que se entregó. */
export default function WhatsappMessages({ messages }: { messages: IWhatsappMessage[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Aviso</th>
            <th>Teléfono</th>
            <th>Plantilla</th>
            <th>Quién</th>
            <th>Resultado</th>
          </tr>
        </thead>
        <tbody>
          {messages.map((message) => (
            <tr key={message.id} className="align-top">
              <td className="whitespace-nowrap">{whatsappDateTime(message.at)}</td>
              <td>{message.label}</td>
              <td className="whitespace-nowrap tabular-nums">{message.to}</td>
              <td className="font-mono text-xs">{message.template}</td>
              <td>{message.by ?? "Automático"}</td>
              <td className={message.ok ? "" : "text-error"}>
                {message.ok ? "Aceptado por Meta" : (message.error ?? "No se pudo mandar el WhatsApp")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
