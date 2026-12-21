"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode } from "react";

type NavItemProps = {
  label: string;
  icon?: ReactNode;
  route: string;
};

export function NavItem({ label, icon, route = "#" }: NavItemProps) {
  // En empresa el proxy reescribe /app a /tenant/app: se compara contra la URL visible
  const pathname = usePathname().replace(/^\/tenant(?=\/)/, "");
  const path = route.split("?")[0];
  const isActive = path === "/app" ? pathname === path : pathname.startsWith(path);

  return (
    <li>
      {/* title: con el menú contraído es el único texto visible del enlace */}
      <Link
        href={route}
        title={label}
        className={`font-semibold in-data-[collapsed=true]:justify-center ${isActive ? "menu-active" : ""}`}
      >
        <NavIcon icon={icon} />
        <span className="min-w-0 break-words whitespace-normal leading-tight in-data-[collapsed=true]:hidden">{label}</span>
      </Link>
    </li>
  );
}

// Mientras carga la pantalla de esta opción, su ícono se cambia por un spinner (useLinkStatus va dentro del <Link>)
function NavIcon({ icon }: { icon?: ReactNode }) {
  const { pending } = useLinkStatus();
  if (pending) return <span className="loading loading-spinner size-4 shrink-0" aria-label="Cargando" />;
  return icon ?? null;
}
