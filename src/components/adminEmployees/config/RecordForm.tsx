"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { useController } from "react-hook-form";
import FieldText from "@/components/ui/form/FieldText";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FormGroup from "@/components/ui/form/FormGroup";
import useZodForm from "@/hooks/useZodForm";
import type { IEmployeeSettingsSections } from "@/lib/adminEmployees/interface";
import { noticeDaysLabel } from "@/lib/adminEmployees/records";
import { MAX_EXPIRY_NOTICES, recordSchema, type SettingsSectionValues } from "@/schemas/employee-settings.schema";
import { SectionForm, useSaveSection } from "./SettingsSection";

type Values = SettingsSectionValues<"record">;

const NOTICES_INFO =
  "A quien subió el documento le llega un aviso en su campana y por correo. Cada aviso sale una sola vez. El mayor también marca desde cuándo un documento sale 'Por vencer'.";

/** Chips con los días de aviso (de mayor a menor, como los guarda el back) y "Agregar aviso" (máximo 5). */
function NoticeDaysField({ editable }: { editable: boolean }) {
  const {
    field: { value, onChange },
    fieldState: { error },
  } = useController<Values, "expiryNoticeDays">({ name: "expiryNoticeDays" });
  const days = Array.isArray(value) ? value : [];
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState("");

  const add = () => {
    const number = Number(draft);
    if (draft.trim() === "" || !Number.isInteger(number) || number < 0 || number > 365) {
      setDraftError("Escribe un número de días de 0 a 365");
      return;
    }
    if (days.includes(number)) {
      setDraftError("Ese aviso ya está");
      return;
    }
    setDraftError("");
    setDraft("");
    onChange([...days, number].sort((a, b) => b - a));
  };

  const full = days.length >= MAX_EXPIRY_NOTICES;
  // El error del back o del esquema viene en la lista (ej. "Hay días de aviso repetidos")
  const listError = error?.message ?? (Array.isArray(error) ? error.find((item) => item?.message)?.message : undefined);

  return (
    <FieldWrapper name="expiryNoticeDays" label="Avisar antes de que venza *" info={NOTICES_INFO} error={draftError || listError}>
      <div className="flex flex-wrap items-center gap-2">
        {days.map((day) => (
          <span key={day} className="badge badge-soft badge-primary gap-1">
            {noticeDaysLabel(day)}
            {editable && (
              <button
                type="button"
                aria-label={`Quitar aviso de ${noticeDaysLabel(day)}`}
                className="cursor-pointer opacity-60 hover:opacity-100"
                onClick={() => onChange(days.filter((item) => item !== day))}
              >
                <X className="size-3" />
              </button>
            )}
          </span>
        ))}
        {!days.length && <span className="text-base-content/60 text-sm">Sin avisos</span>}
        {editable && !full && (
          <span className="join">
            <input
              type="number"
              min={0}
              max={365}
              inputMode="numeric"
              aria-label="Días antes de que venza"
              placeholder="Días"
              className="input input-sm join-item w-20"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                // Enter agrega el aviso en lugar de mandar el formulario
                if (event.key === "Enter") {
                  event.preventDefault();
                  add();
                }
              }}
            />
            <button type="button" className="btn btn-sm join-item" onClick={add}>
              <Plus className="size-4" aria-hidden="true" />
              Agregar aviso
            </button>
          </span>
        )}
      </div>
      {editable && (
        <span className="text-base-content/60 text-xs">0 = el día que vence. Máximo {MAX_EXPIRY_NOTICES} avisos.</span>
      )}
    </FieldWrapper>
  );
}

/** Configuración → Expediente: cuándo salen los avisos de documentos por vencer. */
export default function RecordForm({ values, editable }: { values: IEmployeeSettingsSections["record"]; editable: boolean }) {
  const methods = useZodForm(recordSchema, { defaultValues: values });
  const save = useSaveSection("record", "los avisos del expediente", methods.setError);

  return (
    <SectionForm methods={methods} editable={editable} onSubmit={(record) => save({ record })}>
      <NoticeDaysField editable={editable} />
      <FormGroup md={2}>
        <FieldText<Values>
          name="noticeAt"
          label="Hora de los avisos *"
          type="time"
          info="A partir de esta hora (zona de la empresa) salen los avisos del día."
        />
      </FormGroup>
    </SectionForm>
  );
}
