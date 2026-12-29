import { useState } from "react";
import type { CanvasLayout } from "@/lib/documentCanvas/interface";

const MAX_STEPS = 60;
type History = { past: CanvasLayout[]; present: CanvasLayout; future: CanvasLayout[]; tag: string | null };

/** Diseño con deshacer y rehacer. Los cambios seguidos con la misma etiqueta (escribir, arrastrar) son un solo paso. */
export default function useCanvasHistory(initial: CanvasLayout) {
  const [history, setHistory] = useState<History>({ past: [], present: initial, future: [], tag: null });
  return {
    layout: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    change: (update: (layout: CanvasLayout) => CanvasLayout, tag: string | null = null) =>
      setHistory((current) => {
        const present = update(current.present);
        if (present === current.present) return current;
        const same = tag !== null && tag === current.tag;
        return { past: same ? current.past : [...current.past, current.present].slice(-MAX_STEPS), present, future: [], tag };
      }),
    undo: () =>
      setHistory((current) =>
        current.past.length
          ? { past: current.past.slice(0, -1), present: current.past[current.past.length - 1], future: [current.present, ...current.future], tag: null }
          : current,
      ),
    redo: () =>
      setHistory((current) =>
        current.future.length ? { past: [...current.past, current.present], present: current.future[0], future: current.future.slice(1), tag: null } : current,
      ),
  };
}
