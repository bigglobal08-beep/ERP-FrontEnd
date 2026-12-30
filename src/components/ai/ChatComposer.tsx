"use client";

import { SendHorizontal, Square } from "lucide-react";
import type { KeyboardEvent, Ref } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import { MAX_AI_MESSAGE } from "@/lib/ai/rules";

const COUNT_FROM = MAX_AI_MESSAGE - 500;

/** Cuadro para escribir. Enter envía; Shift + Enter baja de línea. */
export default function ChatComposer({ value, onChange, disabled, answering, closing, onSend, onStop, ref }: {
  value: string;
  onChange: (value: string) => void;
  /** La IA no se puede usar. */
  disabled: boolean;
  answering: boolean;
  /** Ya se detuvo; se espera a que se guarde. */
  closing: boolean;
  onSend: () => void;
  onStop: () => void;
  ref?: Ref<HTMLTextAreaElement>;
}) {
  const tooLong = value.trim().length > MAX_AI_MESSAGE;
  const canSend = !disabled && !answering && !!value.trim() && !tooLong;

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // isComposing: el Enter que confirma un acento o una sugerencia del teclado no envía
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (canSend) onSend();
  };

  return (
    <form
      className="mx-auto w-full max-w-3xl"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend();
      }}
    >
      <div className="flex items-end gap-2">
        <textarea
          ref={ref}
          rows={1}
          aria-label="Escribe tu mensaje"
          placeholder={disabled ? "El chat no está disponible" : "Pregunta sobre los datos de tu empresa"}
          // field-sizing: crece con el texto, hasta el máximo
          className="textarea field-sizing-content max-h-40 min-h-10 min-w-0 flex-1 resize-none"
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        {answering ? (
          <button type="button" className="btn btn-neutral" disabled={closing} onClick={onStop}>
            <Square className="size-4 fill-current" aria-hidden="true" /> {closing ? "Guardando" : "Detener"}
          </button>
        ) : (
          <button type="submit" className="btn btn-primary" disabled={!canSend}>
            <SendHorizontal className="size-4" aria-hidden="true" /> Enviar
          </button>
        )}
      </div>
      <ConditionalRender cond={value.length >= COUNT_FROM}>
        <p className={`mt-1 text-right text-xs tabular-nums ${tooLong ? "text-error" : "text-base-content/60"}`}>
          {value.trim().length.toLocaleString("en-US")} de {MAX_AI_MESSAGE.toLocaleString("en-US")}
        </p>
      </ConditionalRender>
    </form>
  );
}
