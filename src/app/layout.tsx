import type { Metadata } from "next";
import "./globals.css";
// Marco, letra y estilo de cada plantilla de apariencia (después de globals para poder sobrescribir)
import "./appearance.css";
import ModalProvider from "@/components/ui/modal/ModalProvider";
import NewVersionNotice from "@/components/ui/modal/NewVersionNotice";
import AppToaster from "@/components/ui/AppToaster";
import { Inter, Jersey_10, Roboto, VT323 } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/theme";
import { Suspense } from "react";
import NavigationProgress from "@/components/ui/navigation/NavigationProgress";

// Letras de las plantillas de apariencia (Versa: Inter; Cyborg: Roboto). Sin precarga: el navegador las baja solo si la plantilla las usa
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter", preload: false });
const roboto = Roboto({ subsets: ["latin"], display: "swap", weight: ["300", "400", "500", "700"], variable: "--font-roboto", preload: false });
// Arcade: letra de pixeles para títulos, menú y botones (Jersey 10) y de terminal para el texto (VT323)
const jersey = Jersey_10({ subsets: ["latin"], display: "swap", weight: "400", variable: "--font-jersey", preload: false });
const vt323 = VT323({ subsets: ["latin"], display: "swap", weight: "400", variable: "--font-vt323", preload: false });

export const metadata: Metadata = {
  title: "ERP GI Administración",
  description: "",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" data-theme="corporate" className={`${inter.variable} ${roboto.variable} ${jersey.variable} ${vt323.variable}`} suppressHydrationWarning>
      <head>
        {/* Aplica el tema oscuro guardado antes de pintar (sin leer cookies aquí, para no volver dinámica toda la app) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {/* usePathname es dato de la petición: en Suspense para no bloquear el prerender de las rutas */}
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <div className="h-screen flex flex-col overflow-hidden">
          <div className="flex-1 flex flex-col min-h-0 w-min-0 rounded">
            {children}
          </div>
        </div>
        <ModalProvider />
        <NewVersionNotice />
        <AppToaster />
      </body>
    </html>
  );
}
