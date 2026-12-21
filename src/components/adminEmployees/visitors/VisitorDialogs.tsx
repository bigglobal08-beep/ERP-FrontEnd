"use client";

import { LogIn, LogOut } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useController, type FieldValues } from "react-hook-form";
import { findVisitor, registerVisitorEntry, registerVisitorExit } from "@/app/actions/visitors-actions";
import SignatureCanvas, { type SignatureCanvasHandle } from "@/components/portal/SignatureCanvas";
import { Item } from "@/components/portal/PermitDetail";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatDateTimeIn } from "@/lib/adminEmployees/attendance";
import { VISITOR_NAME_MAX, VISITOR_REASON_MAX, type IVisitor, type IVisitorSignature } from "@/lib/adminEmployees/visitors";
import {
  defaultVisitorEntry,
  visitorEntrySchema,
  visitorExitSchema,
  type VisitorEntrySchemaInput,
  type VisitorEntrySchemaType,
} from "@/schemas/visitor.schema";
import { searchEmployeeOptions } from "../employeeOptions";
import FieldVisitorSuggest from "./FieldVisitorSuggest";

// El back acepta hasta 300 KB; recortada y a 600 px una firma pesa unos 10-40 KB
const SIGNATURE_MAX_WIDTH = 600;

// La firma del back (signature) se marca en el lienzo
const mapField = (field: string) => (field === "signature" ? "signed" : field);

/** Lienzo de la firma ligado al campo "signed" del formulario (obligatorio). */
function VisitorSignatureField({ canvasRef }: { canvasRef: RefObject<SignatureCanvasHandle | null> }) {
  const {
    field: { onChange },
    fieldState: { error },
  } = useController<FieldValues>({ name: "signed" });
  return (
    <FieldWrapper name="signed" label="Firma del visitante *" error={error?.message}>
      <SignatureCanvas ref={canvasRef} label="Lienzo para la firma del visitante" clearLabel="Borrar" onInkChange={onChange} />
    </FieldWrapper>
  );
}

/** PNG recortado de la firma; null si no se pudo generar (se avisa). */
async function signatureDataUrl(canvasRef: RefObject<SignatureCanvasHandle | null>) {
  const dataUrl = canvasRef.current?.toTrimmedDataUrl(SIGNATURE_MAX_WIDTH) ?? null;
  if (!dataUrl) await modalError("No se pudo generar la imagen de la firma. Bórrala y vuelve a firmar.");
  return dataUrl;
}

/** Registrar entrada: nombre y empresa con sugerencias, motivo, a quién visita (opcional) y firma. */
export function VisitorEntryDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const methods = useZodForm(visitorEntrySchema, { defaultValues: defaultVisitorEntry });
  const showError = useActionError(methods.setError, mapField);
  const canvasRef = useRef<SignatureCanvasHandle>(null);

  const onSubmit = async (values: VisitorEntrySchemaType) => {
    if (!(await modalConfirm(`¿Registrar la entrada de ${values.name}?`))) return false;
    const signature = await signatureDataUrl(canvasRef);
    if (!signature) return false;
    const res = await withLoading(
      registerVisitorEntry({
        name: values.name,
        company: values.company,
        reason: values.reason,
        hostEmployeeId: values.hostEmployeeId,
        signature,
      }),
      "Registrando entrada...",
    );
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    onSaved();
    await modalSuccess(res.message);
  };

  return (
    <FormDialog title="Registrar entrada" onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldVisitorSuggest<VisitorEntrySchemaInput>
          name="name"
          field="name"
          label="Nombre *"
          placeholder="Nombre del visitante"
          maxLength={VISITOR_NAME_MAX}
          // La empresa de su última visita, solo si aún no se escribió una
          onPick={(suggestion) => {
            if (!methods.getValues("company").trim()) methods.setValue("company", suggestion.company, { shouldDirty: true });
          }}
        />
        <FieldVisitorSuggest<VisitorEntrySchemaInput>
          name="company"
          field="company"
          label="Empresa *"
          placeholder="De dónde viene"
          maxLength={VISITOR_NAME_MAX}
        />
        <FieldTextarea<VisitorEntrySchemaInput> name="reason" label="Motivo *" rows={2} maxLength={VISITOR_REASON_MAX} />
        <FieldMany2one<VisitorEntrySchemaInput>
          name="hostEmployeeId"
          label="A quién visita"
          info="Le llega un aviso a su campana"
          options={[]}
          loadOptions={searchEmployeeOptions}
          allowClear
          placeholder="Opcional: busca al empleado"
        />
        <VisitorSignatureField canvasRef={canvasRef} />
        <div className="mt-2 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm">
            <LogIn className="size-4" aria-hidden="true" />
            Registrar entrada
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}

/** Registrar salida con la segunda firma. 409 = ya había salido: se cierra y se refresca la lista. */
export function VisitorExitDialog({
  visitor,
  timeZone,
  onClose,
  onSaved,
}: {
  visitor: IVisitor;
  timeZone: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const methods = useZodForm(visitorExitSchema, { defaultValues: { signed: false } });
  const showError = useActionError(methods.setError, mapField);
  const canvasRef = useRef<SignatureCanvasHandle>(null);

  const onSubmit = async () => {
    if (!(await modalConfirm(`¿Registrar la salida de ${visitor.name}?`))) return false;
    const signature = await signatureDataUrl(canvasRef);
    if (!signature) return false;
    const res = await withLoading(registerVisitorExit(visitor.id, signature), "Registrando salida...");
    if (!res.success) {
      if (res.status === 409) {
        onClose();
        onSaved();
        await modalError(res.message);
        return;
      }
      await showError(res);
      return false;
    }
    onClose();
    onSaved();
    await modalSuccess(res.message);
  };

  return (
    <FormDialog title="Registrar salida" onClose={onClose}>
      <dl className="mb-2 grid grid-cols-2 gap-3">
        <Item label="Nombre">{visitor.name}</Item>
        <Item label="Empresa">{visitor.company}</Item>
        <Item label="Entrada">{formatDateTimeIn(visitor.entryAt, timeZone)}</Item>
        <Item label="Visita a">{visitor.host ? `#${visitor.host.employeeNumber} ${visitor.host.name}` : "—"}</Item>
      </dl>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <VisitorSignatureField canvasRef={canvasRef} />
        <div className="mt-2 flex justify-end">
          <button type="submit" className="btn btn-neutral btn-sm">
            <LogOut className="size-4" aria-hidden="true" />
            Registrar salida
          </button>
        </div>
      </FormLayout>
    </FormDialog>
  );
}

function SignatureCard({ title, signature, timeZone }: { title: string; signature: IVisitorSignature | null; timeZone: string }) {
  return (
    <div className="border-base-300 rounded-box flex flex-col gap-2 border p-3">
      <span className="text-sm font-medium">{title}</span>
      {!signature ? (
        <span className="text-base-content/60 text-sm">Sigue dentro.</span>
      ) : (
        <>
          {/* Fondo blanco: la firma es tinta oscura sobre transparente */}
          <div className="rounded-field flex h-28 items-center justify-center bg-white p-2">
            {signature.url ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL firmada temporal del almacenamiento
              <img src={signature.url} alt={title} className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-sm text-neutral-500">No se pudo cargar la firma.</span>
            )}
          </div>
          <span className="text-base-content/70 text-xs">
            {formatDateTimeIn(signature.signedAt, timeZone)} · Registró: {signature.by.name || "—"}
          </span>
        </>
      )}
    </div>
  );
}

/** Detalle de la visita con las dos firmas (se pide al abrir: las URLs firmadas duran 1 h). */
export function VisitorDetailDialog({
  visitorId,
  timeZone,
  onClose,
}: {
  visitorId: string;
  timeZone: string;
  onClose: () => void;
}) {
  const [visitor, setVisitor] = useState<IVisitor | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const res = await findVisitor(visitorId);
      if (!alive) return;
      if (res.success && res.data) setVisitor(res.data);
      else setError(res.message);
    };
    void load();
    return () => {
      alive = false;
    };
  }, [visitorId]);

  return (
    <FormDialog title="Visita" onClose={onClose} wide>
      {error ? (
        <StateMessage variant="error" message={error} />
      ) : !visitor ? (
        <div className="flex justify-center p-6">
          <span className="loading loading-spinner" aria-label="Cargando visita" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Item label="Nombre">{visitor.name}</Item>
            <Item label="Empresa">{visitor.company}</Item>
            <Item label="Visita a">{visitor.host ? `#${visitor.host.employeeNumber} ${visitor.host.name}` : "—"}</Item>
            <Item label="Entrada">{formatDateTimeIn(visitor.entryAt, timeZone)}</Item>
            <Item label="Salida">{visitor.exitAt ? formatDateTimeIn(visitor.exitAt, timeZone) : "Dentro"}</Item>
            <Item label="Motivo">
              <span className="break-words whitespace-pre-line">{visitor.reason}</span>
            </Item>
          </dl>
          <div className="grid gap-3 sm:grid-cols-2">
            <SignatureCard title="Firma de entrada" signature={visitor.entrySignature} timeZone={timeZone} />
            <SignatureCard title="Firma de salida" signature={visitor.exitSignature} timeZone={timeZone} />
          </div>
        </div>
      )}
    </FormDialog>
  );
}
