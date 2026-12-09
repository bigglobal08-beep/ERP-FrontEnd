"use client";

import { Info } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";

type Position = "top" | "right" | "bottom" | "left";

const GAP = 6;
const MARGIN = 4;

/**
 * Ícono de ayuda junto a un label: muestra la explicación con hover, con foco (Tab) y al tocarlo en el celular;
 * se oculta al salir, al tocar fuera o con Escape. Es un <span> y no un <button> para que siga funcionando dentro
 * de un fieldset deshabilitado (solo lectura).
 *
 * El texto se dibuja en el top layer (Popover API) y no con el tooltip de CSS de daisyUI: así no lo recortan las
 * tablas con overflow ni los modales. Si no cabe del lado pedido, se pone del lado contrario.
 */
export default function InfoTip({ text, position = "top" }: { text: string; position?: Position }) {
  const tipId = useId();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const open = hover || focus;

  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!tip) return;
    if (!open) {
      if (tip.matches(":popover-open")) tip.hidePopover();
      return;
    }
    if (!tip.matches(":popover-open")) tip.showPopover();

    const place = () => {
      const trigger = triggerRef.current?.getBoundingClientRect();
      if (!trigger) return;
      const { offsetWidth: width, offsetHeight: height } = tip;
      const fits = {
        top: trigger.top - GAP - height >= MARGIN,
        bottom: trigger.bottom + GAP + height <= window.innerHeight - MARGIN,
        left: trigger.left - GAP - width >= MARGIN,
        right: trigger.right + GAP + width <= window.innerWidth - MARGIN,
      };
      const opposite: Record<Position, Position> = { top: "bottom", bottom: "top", left: "right", right: "left" };
      const side = fits[position] || !fits[opposite[position]] ? position : opposite[position];

      let top: number;
      let left: number;
      if (side === "top" || side === "bottom") {
        top = side === "top" ? trigger.top - GAP - height : trigger.bottom + GAP;
        left = trigger.left + trigger.width / 2 - width / 2;
      } else {
        top = trigger.top + trigger.height / 2 - height / 2;
        left = side === "left" ? trigger.left - GAP - width : trigger.right + GAP;
      }
      // Nunca fuera de la pantalla (celular)
      tip.style.left = `${Math.max(MARGIN, Math.min(left, window.innerWidth - width - MARGIN))}px`;
      tip.style.top = `${Math.max(MARGIN, Math.min(top, window.innerHeight - height - MARGIN))}px`;
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, position]);

  return (
    <>
      <span
        ref={triggerRef}
        tabIndex={0}
        role="img"
        aria-label={text}
        className="text-base-content/50 hover:text-base-content focus-visible:text-base-content focus-visible:outline-base-content/40 inline-flex shrink-0 cursor-help rounded-full align-middle focus-visible:outline-2 focus-visible:outline-offset-1"
        // Solo el mouse abre con hover; en el celular el toque da el foco
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(false)}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          // Escape cierra la ayuda, no el modal donde esté
          e.preventDefault();
          e.stopPropagation();
          setHover(false);
          setFocus(false);
        }}
        // Dentro de un <label> o un <summary>, tocar la ayuda no debe activar nada más
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <Info className="size-3.5" aria-hidden="true" />
      </span>
      <span
        ref={tipRef}
        id={tipId}
        popover="manual"
        // El lector de pantalla ya lo lee del aria-label del ícono
        aria-hidden="true"
        // Sin clase de display: el navegador lo oculta mientras no esté abierto (un "block" lo dejaba siempre visible)
        className="rounded-field bg-neutral text-neutral-content pointer-events-none fixed inset-auto m-0 w-max max-w-72 px-2 py-1 text-left text-sm font-normal leading-snug whitespace-normal shadow-md"
      >
        {text}
      </span>
    </>
  );
}
