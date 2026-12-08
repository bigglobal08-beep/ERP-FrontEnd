"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { deleteBranch } from "@/app/actions/branches-actions";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import type { IBranch } from "@/lib/branches/interface";
import { BRANCHES_PATH } from "@/lib/branches/routes";

// Eliminar es definitivo y solo procede si la sucursal nunca se usó; si no, se explica por qué y se sugiere archivar
export default function BranchDelete({ branch }: { branch: IBranch }) {
  const router = useRouter();
  const deletable = branch.deletable ?? { allowed: false, reason: null };

  const remove = async () => {
    const ok = await modalConfirm(`Se eliminará ${branch.name} (${branch.code}). No se puede deshacer.`, {
      title: "¿Eliminar la sucursal?",
      confirmText: "Eliminar",
      danger: true,
    });
    if (!ok) return;
    const res = await withLoading(deleteBranch(branch.id), "Eliminando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.push(BRANCHES_PATH);
  };

  return (
    <div className="border-base-300 mt-6 flex flex-wrap items-center justify-between gap-2 rounded-box border p-4">
      <div className="text-sm">
        <p className="font-medium">Eliminar sucursal</p>
        <p className="text-base-content/60">
          {deletable.allowed
            ? "Definitivo. Solo se puede porque nunca se ha usado; para dejar de usarla, archívala."
            : `No se puede eliminar: ${deletable.reason ?? "ya se usó"}. Para dejar de usarla, archívala.`}
        </p>
      </div>
      <button type="button" className="btn btn-error btn-outline btn-sm" disabled={!deletable.allowed} onClick={remove}>
        <Trash2 className="size-4" />
        Eliminar
      </button>
    </div>
  );
}
