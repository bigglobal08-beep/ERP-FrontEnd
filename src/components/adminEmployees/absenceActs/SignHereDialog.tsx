"use client";

import { useRef, useState } from "react";
import SignatureCanvas, { type SignatureCanvasHandle } from "@/components/portal/SignatureCanvas";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldSelect from "@/components/ui/form/FieldSelect";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import type { ActSignInput } from "@/lib/adminEmployees/absenceActs";
import { SECRET_INFO } from "@/lib/adminEmployees/permits";
import type { ActionResponse } from "@/lib/definitions";
import { MAX_SIGNATURE_BYTES } from "@/lib/portal/interface";
import { signHereSchema, type SignHereSchemaType } from "@/schemas/absenceAct.schema";
import type { SignatureSlotView } from "./ActParts";

/** PNG del lienzo en base64, sin el prefijo data:image/png;base64, */
export const blobToBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * Firmar aquí (sesión de RH). Quién firma: el asignado (trabajador y testigos) o uno de los candidatos (líder y RH).
 * Confirma con su NIP o contraseña. Si el back dice que no tiene firma guardada (400 en signature), aparece el lienzo
 * para dibujarla y se reenvía: se guarda como su firma.
 */
export default function SignHereDialog<T>({
  slot,
  onSign,
  onClose,
  onSigned,
  onFailure,
}: {
  slot: SignatureSlotView;
  // Llama al back (acta o penalización) con quién firma, el NIP y la firma dibujada
  onSign: (input: ActSignInput) => Promise<ActionResponse<T>>;
  onClose: () => void;
  onSigned: (record: T) => void;
  onFailure: (response: ActionResponse<unknown>) => Promise<void>;
}) {
  const fixed = slot.assignedTo ?? (slot.candidates.length === 1 ? slot.candidates[0] : null);
  const methods = useZodForm(signHereSchema, { defaultValues: { signerId: fixed?.id ?? "", secret: "" } });
  const canvasRef = useRef<SignatureCanvasHandle>(null);
  const [drawMessage, setDrawMessage] = useState<string | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [inkError, setInkError] = useState<string | null>(null);

  const onSubmit = async (values: SignHereSchemaType) => {
    if (!fixed && !values.signerId) {
      methods.setError("signerId", { type: "manual", message: "Elige quién firma" });
      return false;
    }
    let signature: string | undefined;
    if (drawMessage) {
      if (!hasInk) {
        setInkError("Dibuja la firma");
        return false;
      }
      const blob = await canvasRef.current?.toBlob();
      if (!blob) {
        await modalError("No se pudo generar la imagen de la firma.");
        return false;
      }
      if (blob.size > MAX_SIGNATURE_BYTES) {
        setInkError("La firma pesa más de 300 KB. Límpiala y dibújala con menos trazos.");
        return false;
      }
      signature = await blobToBase64(blob);
    }
    const res = await withLoading(
      onSign({
        // Solo hace falta cuando el líder o RH tienen más de un candidato
        signerId: slot.assignedTo ? undefined : values.signerId || undefined,
        secret: values.secret,
        signature,
      }),
      "Registrando firma...",
    );
    if (res.success && res.data) {
      onClose();
      onSigned(res.data);
      void modalSuccess(res.message);
      return;
    }
    if (res.status === 400 && res.fieldErrors?.length) {
      let marked = false;
      for (const { field, message } of res.fieldErrors) {
        if (field === "signature") {
          setDrawMessage(message);
          marked = true;
        } else if (field === "secret" || field === "signerId") {
          methods.setError(field, { type: "server", message });
          marked = true;
        }
      }
      if (marked) return false;
    }
    onClose();
    // 429: demasiados intentos de esa persona
    if (res.status === 429 || res.status === 400) await modalError(res.message);
    else await onFailure(res);
  };

  return (
    <FormDialog title={`Firmar aquí · ${slot.label}`} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        {fixed ? (
          <p className="mb-2 text-sm">
            Firma <span className="font-medium">#{fixed.employeeNumber} {fixed.name}</span>
          </p>
        ) : (
          <FieldSelect<SignHereSchemaType>
            name="signerId"
            label="¿Quién firma? *"
            options={slot.candidates.map((person) => ({ value: person.id, label: `#${person.employeeNumber} ${person.name}` }))}
            placeholder="Elige quién firma"
          />
        )}
        <FieldText<SignHereSchemaType>
          name="secret"
          label="NIP o contraseña de quien firma *"
          type="password"
          autoComplete="off"
          maxLength={128}
          info={SECRET_INFO}
          autoFocus
        />
        <ConditionalRender cond={!!drawMessage}>
          <div className="mt-2 flex flex-col gap-1">
            <p className="text-warning text-sm">{drawMessage}. Dibújala abajo: se guarda como su firma.</p>
            <SignatureCanvas
              ref={canvasRef}
              label="Lienzo para dibujar la firma de quien firma"
              onInkChange={(value) => {
                setHasInk(value);
                if (value) setInkError(null);
              }}
            />
            {inkError && <p className="text-error text-sm">{inkError}</p>}
          </div>
        </ConditionalRender>
        <button type="submit" className="btn btn-primary btn-sm mt-3">Firmar</button>
      </FormLayout>
    </FormDialog>
  );
}
