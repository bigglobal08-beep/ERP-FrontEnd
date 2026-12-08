"use client";

import { Check, ChevronDown, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setCurrentBranch } from "@/app/actions/session-branch-actions";
import type { ISessionBranch } from "@/lib/tenantAuth/interface";

// Selector de sucursal actual (barra superior). Los documentos (ventas, entradas, traspasos...) se crean en ella.
// Con una sola sucursal solo se muestra su nombre.
export default function BranchSwitcher({ branches, currentBranchId }: { branches: ISessionBranch[]; currentBranchId: string | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const current = branches.find((branch) => branch.id === currentBranchId) ?? branches[0];
  if (!current) return null;

  const label = (
    <>
      {pending ? <span className="loading loading-spinner loading-xs" /> : <Store className="size-4 shrink-0" aria-hidden="true" />}
      <span className="max-w-40 truncate">{current.name}</span>
    </>
  );
  if (branches.length === 1) {
    return <span className="text-base-content/70 hidden items-center gap-2 text-sm sm:flex" title="Sucursal actual">{label}</span>;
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
      <button type="button" tabIndex={0} className="btn btn-ghost btn-sm gap-2" aria-label="Cambiar de sucursal" title="Sucursal actual">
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
