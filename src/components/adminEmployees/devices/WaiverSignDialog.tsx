"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useWatch } from "react-hook-form";
import { signDeviceWaiver } from "@/app/actions/devices-actions";
import { blobToBase64 } from "@/components/adminEmployees/absenceActs/SignHereDialog";
import SignatureCanvas, { type SignatureCanvasHandle } from "@/components/portal/SignatureCanvas";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldRadio from "@/components/ui/form/FieldRadio";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import TopError from "@/components/ui/form/TopError";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import useZodForm from "@/hooks/useZodForm";
import { assigneeName, type IDeviceAssignment, type IDeviceDetail, type IWaiverSignature } from "@/lib/adminEmployees/devices";
import { SECRET_INFO } from "@/lib/adminEmployees/permits";
import { MAX_SIGNATURE_BYTES } from "@/lib/portal/interface";
import { waiverSignSchema, type WaiverSignSchemaInput, type WaiverSignSchemaType } from "@/schemas/device.schema";
import { searchEmployeeOptions } from "../employeeOptions";

type Values = WaiverSignSchemaInput;

const MODE_OPTIONS = [
  { value: "saved", label: "Su firma guardada" },
  { value: "draw", label: "Dibujar la firma" },
];

/**
 * Firmar en persona una casilla de la responsiva (sesión de RH).
 *  - Quien recibe, si es empleado: su NIP o contraseña, con su firma guardada o una dibujada (se guarda como su firma).
 *  - Quien recibe, si es persona externa: solo la firma dibujada.
 *  - Por la empresa: el elegido al asignar u otro empleado (signerId), con su NIP o contraseña y su firma.
 * 200 regresa el detalle completo; 409 (ya se firmó, la devolución aún no, otro la firmó al mismo tiempo) recarga.
 */
export default function WaiverSignDialog({
  device,
  assignment,
  signature,
  onClose,
  onSigned,
  onReload,
}: {
  device: IDeviceDetail;
  assignment: IDeviceAssignment;
  signature: IWaiverSignature;
  onClose: () => void;
  onSigned: (device: IDeviceDetail) => void;
  onReload: () => Promise<void>;
}) {
  const router = useRouter();
  const isCompany = signature.role === "company";
  const external = !isCompany && !!assignment.externalPerson;
  const expectedId = signature.expected?.employeeId ?? null;
  const methods = useZodForm(waiverSignSchema, {
    defaultValues: { signerId: isCompany ? expectedId : null, secret: "", signatureMode: "saved" },
  });
  const mode = useWatch({ control: methods.control, name: "signatureMode" });
  const canvasRef = useRef<SignatureCanvasHandle>(null);
  const [hasInk, setHasInk] = useState(false);
  const [inkError, setInkError] = useState<string | null>(null);
  const [drawMessage, setDrawMessage] = useState<string | null>(null);
  const [topError, setTopError] = useState<string | null>(null);
  const drawing = external || mode === "draw";

  // El elegido al asignar sale ya en el selector; quien recibe no puede firmar por la empresa
  const signerOptions = expectedId && signature.expected ? [{ value: expectedId, label: signature.expected.name }] : [];
  const receiverId = assignment.employee?.id ?? null;
  const searchSigners = async (search: string) =>
    (await searchEmployeeOptions(search)).filter((option) => option.value !== receiverId);

  const onSubmit = async (values: WaiverSignSchemaType) => {
    setTopError(null);
    if (isCompany && !values.signerId) {
      methods.setError("signerId", { type: "manual", message: "Elige quién firma por la empresa" });
      return false;
    }
    if (!external && !values.secret.trim()) {
      methods.setError("secret", { type: "manual", message: "Escribe el NIP o la contraseña de quien firma" });
      return false;
    }
    let drawn: string | undefined;
    if (drawing) {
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
      drawn = await blobToBase64(blob);
    }

    const res = await withLoading(
      signDeviceWaiver(device.id, assignment.id, signature.slot, {
        // Solo si firma otro en lugar del elegido al asignar
        signerId: isCompany && values.signerId && values.signerId !== expectedId ? values.signerId : undefined,
        secret: external ? undefined : values.secret,
        signature: drawn,
      }),
      "Registrando firma...",
    );
    if (res.success && res.data) {
      onClose();
      onSigned(res.data);
      void modalSuccess(res.message);
      return;
    }
    if (res.status === 400) {
      let marked = false;
      for (const { field, message } of res.fieldErrors ?? []) {
        if (field === "signature") {
          // Sin firma guardada: se pide dibujarla
          if (!external) methods.setValue("signatureMode", "draw");
          setDrawMessage(message);
          marked = true;
        } else if (field === "secret" || field === "signerId") {
          methods.setError(field, { type: "server", message });
          marked = true;
        }
      }
      if (!marked) setTopError(res.message);
      return false;
    }
    onClose();
    await modalError(res.message);
    // 409: ya se firmó, todavía no se recoge u otro la firmó al mismo tiempo
    if (res.status === 409) await onReload();
    else if (res.status === 403 || res.status === 404) router.refresh();
  };

  return (
    <FormDialog title={`Firmar en persona · ${signature.label}`} onClose={onClose}>
      <TopError message={topError} />
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        {isCompany ? (
          <FieldMany2one<Values>
            name="signerId"
            label="Firma *"
            options={signerOptions}
            loadOptions={searchSigners}
            placeholder="Busca por nombre o número"
            info="Quien firma por la empresa. Puedes elegir a otro empleado activo si el elegido no está."
          />
        ) : (
          <p className="mb-2 text-sm">
            Firma <span className="font-medium">{signature.expected?.name ?? assigneeName(assignment)}</span>
            {external && <span className="text-base-content/60"> (persona externa)</span>}
          </p>
        )}
        <ConditionalRender cond={!external}>
          <FieldText<Values>
            name="secret"
            label="NIP o contraseña de quien firma *"
            type="password"
            autoComplete="off"
            maxLength={128}
            info={SECRET_INFO}
          />
          <FieldRadio<Values> name="signatureMode" label="Firma" options={MODE_OPTIONS} variant="buttons" orientation="horizontal" />
        </ConditionalRender>
        <ConditionalRender cond={drawing}>
          <div className="mt-2 flex flex-col gap-1">
            {drawMessage && <p className="text-warning text-sm">{drawMessage}</p>}
            <p className="text-base-content/70 text-xs">
              {external ? "Que la persona dibuje su firma." : "La firma dibujada se guarda como su firma."}
            </p>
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
        <button type="submit" className="btn btn-primary btn-sm mt-3">
          Firmar
        </button>
      </FormLayout>
    </FormDialog>
  );
}
