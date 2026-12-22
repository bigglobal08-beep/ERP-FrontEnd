import { ArrowDown, ArrowRight } from "lucide-react";
import { Fragment } from "react";
import {
  DOC_MODULE_LABELS,
  type IDocFlow,
  type IDocFlowState,
} from "@/lib/docs";
import { DOC_MODULE_TONE } from "./docIcons";

const TONE: Record<NonNullable<IDocFlowState["tone"]>, string> = {
  neutral: "border-base-content/30",
  info: "border-info",
  success: "border-success",
  warning: "border-warning",
  error: "border-error",
};

function State({ state, index }: { state: IDocFlowState; index?: number }) {
  return (
    <div
      className={`bg-base-100 flex min-w-36 flex-1 flex-col gap-1 rounded-box border border-base-300 border-t-4 p-3 shadow-sm ${TONE[state.tone ?? "neutral"]}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold leading-tight">{state.label}</span>
        {index !== undefined && (
          <span className="text-base-content/40 text-xs tabular-nums">
            {index + 1}
          </span>
        )}
      </div>
      {state.note && (
        <span className="text-base-content/70 text-xs leading-snug">
          {state.note}
        </span>
      )}
      {state.module && (
        <span
          className={`badge badge-soft badge-xs mt-auto ${DOC_MODULE_TONE[state.module]}`}
        >
          {DOC_MODULE_LABELS[state.module]}
        </span>
      )}
    </div>
  );
}

/** Diagrama de un flujo: estados en orden con flechas (en columna en el celular) y sus salidas aparte. */
export default function DocFlow({ flow }: { flow: IDocFlow }) {
  return (
    <figure className="bg-base-200/60 rounded-box p-4">
      {flow.title && (
        <figcaption className="mb-3 text-sm font-semibold">
          {flow.title}
        </figcaption>
      )}
      <div className="flex flex-col items-stretch gap-2 md:flex-row md:items-stretch">
        {flow.states.map((state, index) => (
          <Fragment key={state.label}>
            {index > 0 && (
              <div
                className="text-base-content/40 flex items-center justify-center"
                aria-hidden="true"
              >
                <ArrowRight className="hidden size-5 md:block" />
                <ArrowDown className="size-5 md:hidden" />
              </div>
            )}
            <State state={state} index={index} />
          </Fragment>
        ))}
      </div>
      {!!flow.exits?.length && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-base-content/60">
            También puede terminar en:
          </span>
          {flow.exits.map((state) => (
            <span
              key={state.label}
              className={`badge badge-outline h-auto py-1 whitespace-normal ${state.tone === "error" ? "badge-error" : "badge-warning"}`}
            >
              <strong>{state.label}</strong>
              {state.note && <span className="opacity-80">· {state.note}</span>}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}
