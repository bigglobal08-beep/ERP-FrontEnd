"use client";

import { Tag } from "lucide-react";
import { useState } from "react";
import type { LabelFormat } from "@/lib/documentCanvas/interface";
import type { LabelRow } from "@/lib/labels/interface";
import LabelPrintDialog from "./LabelPrintDialog";

/** Botón «Etiquetas» de una ficha. */
export default function LabelPrintButton({ type, rows }: { type: LabelFormat; rows: LabelRow[] }) {
  const [open, setOpen] = useState(false);
  if (!rows.length) return null;
  return (
    <>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>
        <Tag className="size-4" aria-hidden="true" />
        Etiquetas
      </button>
      {open && <LabelPrintDialog type={type} rows={rows} onClose={() => setOpen(false)} />}
    </>
  );
}
