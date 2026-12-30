"use client";

import { Check, ChevronDown, Lock, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSyncExternalStore, useTransition } from "react";
import toast from "react-hot-toast";
import { setCurrentBranch } from "@/app/actions/session-branch-actions";
import { isBranchLocked, subscribeBranchLock } from "@/hooks/useBranchLock";
import type { ISessionBranch } from "@/lib/tenantAuth/interface";

// Selector de sucursal actual (barra superior). Los documentos (ventas, entradas, traspasos...) se crean en ella.
// Con una sola sucursal solo se muestra su nombre. Mientras se captura un documento de la sucursal (useBranchLock),
// queda bloqueado con un candado y avisa por qué.
export default function BranchSwitcher({ branches, currentBranchId }: { branches: ISessionBranch[]; currentBranchId: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const locked = useSyncExternalStore(subscribeBranchLock, isBranchLocked, () => false);
  const current = branches.find((branch) => branch.id === currentBranchId) ?? branches[0];
  if (!current) return null;

  const label = (
    <>
      {pending ? <span className="loading loading-spinner loading-xs" /> : <Store className="size-4 shrink-0" aria-hidden="true" />}
      <span className="max-w-16 truncate sm:max-w-40">{current.name}</span>
    </>
  );
  if (branches.length === 1) {
    return <span className="text-base-content/70 hidden items-center gap-2 text-sm sm:flex" title="Sucursal actual">{label}</span>;
  }

  if (locked) {
    return (
      <button
        type="button"
        className="btn btn-ghost btn-sm gap-2 px-2 sm:px-3 opacity-70"
        title="Termina o cancela el documento para cambiar de sucursal"
        aria-label="Cambio de sucursal bloqueado mientras capturas un documento"
        onClick={() =>
          toast("Estás capturando un documento de esta sucursal. Guárdalo o cancélalo para cambiar de sucursal.", {
            id: "branch-locked",
            icon: "🔒",
          })
        }
      >
        <Store className="size-4 shrink-0" aria-hidden="true" />
        <span className="max-w-16 truncate sm:max-w-40">{current.name}</span>
        <Lock className="size-3" aria-hidden="true" />
      </button>
    );
  }

  const choose = (id: string) => {
    (document.activeElement as HTMLElement | null)?.blur();
    if (id === current.id) return;
    startTransition(async () => {
      await setCurrentBranch(id);
      router.refresh();
    });
  };

  return (
    <div className="dropdown dropdown-end">
      <button type="button" tabIndex={0} className="btn btn-ghost btn-sm gap-2 px-2 sm:px-3" aria-label="Cambiar de sucursal" title="Sucursal actual">
        {label}
        <ChevronDown className="size-3 opacity-60" />
      </button>
      <ul tabIndex={0} className="dropdown-content menu menu-sm bg-base-100 rounded-box border-base-300 z-30 mt-1 w-60 border p-1 shadow">
        {branches.map((branch) => (
          <li key={branch.id}>
            <button type="button" onClick={() => choose(branch.id)}>
              <Check className={`size-4 ${branch.id === current.id ? "" : "invisible"}`} />
              <span className="flex-1 truncate">{branch.name}</span>
              <span className="text-base-content/50 text-xs">{branch.code}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
