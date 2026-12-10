"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { deleteWarehouse } from "@/app/actions/warehouses-actions";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import type { IWarehouse } from "@/lib/warehouses/interface";
import { WAREHOUSES_PATH } from "@/lib/warehouses/routes";

// Eliminar es definitivo y solo procede si el almacén nunca se usó; si no, se explica por qué y se sugiere archivar
export default function WarehouseDelete({ warehouse }: { warehouse: IWarehouse }) {
  const router = useRouter();
  const deletable = warehouse.deletable ?? { allowed: false, reason: null };

  const remove = async () => {
    const ok = await modalConfirm(`Se eliminará ${warehouse.name} (${warehouse.code}). No se puede deshacer.`, {
      title: "¿Eliminar el almacén?",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(deleteWarehouse(warehouse.id), "Eliminando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.push(WAREHOUSES_PATH);
  };

  return (
    <div className="border-base-300 mt-6 flex flex-wrap items-center justify-between gap-2 rounded-box border p-4">
      <div className="text-sm">
        <p className="font-medium">Eliminar almacén</p>
        <p className="text-base-content/60">
          {deletable.allowed
            ? "Definitivo. Solo se puede porque nunca se ha usado; para dejar de usarlo, archívalo."
            : `No se puede eliminar: ${deletable.reason ?? "ya se usó"}. Para dejar de usarlo, archívalo.`}
        </p>
      </div>
      <button type="button" className="btn btn-error btn-outline btn-sm" disabled={!deletable.allowed} onClick={remove}>
        <Trash2 className="size-4" />
        Eliminar
      </button>
    </div>
  );
}
