import type { IDocArticle } from "../types";

const RH = "/app/admin-employees";
const rh = (path: string) => `${RH}/${path}`;

export const HR_DOCS: IDocArticle[] = [
  {
    slug: "recursos-humanos",
    title: "Recursos humanos: visión general",
    module: "hr",
    kind: "overview",
    summary:
      "Empleados y expedientes, asistencia con checadores, faltas, retardos y actas, vacaciones, permisos, horas extra, incapacidades, prenómina y el portal del empleado.",
    keywords: [
      "rh",
      "recursos humanos",
      "empleados",
      "nomina",
      "prenomina",
      "asistencia",
      "personal",
    ],
    screens: [RH],
    requires: [
      rh("employees"),
      rh("attendance"),
      rh("absences"),
      rh("vacations"),
      rh("prepayroll"),
    ],
    sections: [
      {
        title: "Personal",
        body: [
          "**Empleados:** el expediente de cada persona; **Documentos por vencer** avisa lo que caduca.",
          "**Departamentos** y **Organigrama**.",
          "**Configuración:** reglas del módulo (horarios, periodos de nómina, tolerancias, documentos).",
        ],
      },
      {
        title: "Asistencia",
        body: [
          "**Checadores:** las tabletas de checado por sucursal; **Avisos del checador:** mensajes que ven los empleados al checar.",
          "**Asistencia:** checadas por día y, en otra pestaña, las checadas sin conexión por validar.",
          "**Faltas:** se generan al procesar el día; RH las justifica, cancela o restaura. Con la prenómina cerrada ya no cambian.",
          "**Actas** por falta injustificada y **Penalizaciones** por faltas o retardos del periodo.",
          "**Pase de lista:** lista de emergencia; varias personas palomean a la vez y funciona aunque se pierda la conexión.",
          "**Visitantes:** registro de visitas con sugerencias de visitas anteriores.",
        ],
      },
      {
        title: "Incidencias y nómina",
        body: [
          "**Vacaciones:** saldo por aniversario; «Ajustar saldo» carga lo que el empleado tomó antes del sistema.",
          "**Permisos**, **Horas extra** (con el periodo de nómina en que se pagan) e **Incapacidades** (folio, ramo y fechas).",
          // CONSTANCIAS OCULTAS
          // "**Constancias** con firmas (del empleado o su negativa).",
          "**Prestaciones** y **Prenómina:** las incidencias del periodo por fecha de nómina; un renglón de una prenómina cerrada se pasa a una abierta.",
        ],
      },
    ],
    related: ["portal-del-empleado"],
  },
  {
    slug: "portal-del-empleado",
    title: "Mi portal (empleados)",
    module: "hr",
    kind: "howto",
    summary:
      "Lo que cada empleado hace por su cuenta: pedir vacaciones y permisos, ver sus horas extra, firmar documentos y registrar su firma.",
    keywords: [
      "mi portal",
      "empleado",
      "pedir vacaciones",
      "solicitar permiso",
      "firmar",
      "mi firma",
      "por firmar",
    ],
    screens: ["/app/me"],
    steps: [
      {
        title: "Entra a tu portal",
        body: "Si tu usuario está ligado a un empleado, en el menú de tu nombre está «Mi portal». Los empleados sin usuario entran con su número y su NIP o contraseña.",
      },
      {
        title: "Registra tu firma",
        body: "«Mi firma»: la que se pone en actas y demás documentos que firmas.",
        href: "/app/me/signature",
      },
      {
        title: "Pide vacaciones o permisos",
        body: "En Vacaciones ves tu saldo y pides días; en Permisos, los permisos. RH los aprueba.",
        href: "/app/me/vacations",
      },
      {
        title: "Firma lo pendiente",
        body: "«Por firmar» junta las actas y demás documentos que esperan tu firma.",
        href: "/app/me/to-sign",
      },
    ],
    related: ["recursos-humanos"],
  },
];
