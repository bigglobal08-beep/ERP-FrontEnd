import { Montserrat } from "next/font/google";
import type { ReactNode } from "react";

// Montserrat es la letra del título de Corporativo; cada plantilla puede cambiarla (globals.css, .app-title)
const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  weight: "800",
  variable: "--font-montserrat",
});

export default function PageTitle({
  title,
  avatar,
  children,
}: {
  title: string;
  // Foto de la persona, a la izquierda del título
  avatar?: ReactNode;
  children?: ReactNode;
}) {
  const heading = (
    <h1 className={`${montserrat.variable} app-title min-w-0 text-3xl break-words md:text-4xl`}>{title}</h1>
  );
  return (
    <header className="app-page-header mb-4 flex flex-wrap items-center justify-between gap-3">
      {avatar ? (
        <div className="flex min-w-0 items-center gap-3">
          {avatar}
          {heading}
        </div>
      ) : (
        heading
      )}
      {children && (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </header>
  );
}
