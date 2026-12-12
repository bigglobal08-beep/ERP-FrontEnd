"use client";

import { UserCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchStockKeepers } from "@/app/actions/inventory-actions";

type Option = { id: string; name: string; position: string | null };
export type StaffValues = { pickerId: string; receiverId: string };

/** Un almacenista: lista para elegir si se puede capturar ahora; si no, el nombre guardado. */
function StaffField({
  label,
  branchId,
  value,
  savedName,
  editable,
  required,
  onChange,
}: {
  label: string;
  branchId: string | null;
  value: string;
  savedName: string | null;
  editable: boolean;
  required: boolean;
  onChange: (value: string) => void;
}) {
  const [options, setOptions] = useState<{ key: string; list: Option[] }>({ key: "", list: [] });
  const key = branchId ?? "";
  const list = options.key === key ? options.list : [];

  useEffect(() => {
    if (!editable) return;
    let alive = true;
    fetchStockKeepers(branchId).then((res) => alive && setOptions({ key: branchId ?? "", list: res.data ?? [] }));
    return () => {
      alive = false;
    };
  }, [editable, branchId]);

  return (
    <label className="flex min-w-56 flex-col gap-1">
      <span className="text-xs font-medium">
        {label}
        {required && editable ? " *" : ""}
      </span>
      {editable ? (
        <select className="select select-sm" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>
          <option value="">{savedName ?? "Elige al almacenista"}</option>
          {list.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
              {option.position ? ` · ${option.position}` : ""}
            </option>
          ))}
        </select>
      ) : (
        <span className="text-sm">{savedName ?? "-"}</span>
      )}
    </label>
  );
}

/**
 * Almacenistas del documento (Surtió / Recibió). Se capturan al aplicar, enviar, autorizar o recibir (obligatorios
 * en ese momento; el back lo valida). Entre sucursales, cada lado lo captura alguien de su sucursal.
 */
export default function StaffPanel({
  picker,
  receiver,
  values,
  onChange,
}: {
  // null = el documento no lleva ese almacenista
  picker: { branchId: string | null; savedName: string | null; editable: boolean; required: boolean } | null;
  receiver: { branchId: string | null; savedName: string | null; editable: boolean; required: boolean } | null;
  values: StaffValues;
  onChange: (values: StaffValues) => void;
}) {
  if (!picker && !receiver) return null;
  return (
    <section className="border-base-300 rounded-box mb-3 flex flex-wrap items-end gap-4 border p-3">
      <UserCheck className="text-base-content/50 mb-2 size-5" aria-hidden="true" />
      {picker && (
        <StaffField label="Surtió" {...picker} value={values.pickerId} onChange={(pickerId) => onChange({ ...values, pickerId })} />
      )}
      {receiver && (
        <StaffField label="Recibió" {...receiver} value={values.receiverId} onChange={(receiverId) => onChange({ ...values, receiverId })} />
      )}
    </section>
  );
}
