import type { IDocArticle } from "../types";

const VEHICLES = "/app/fleet/vehicles";
const TRAILERS = "/app/fleet/trailers";
const DRIVERS = "/app/fleet/drivers";
const SETTINGS = "/app/fleet/settings";
const TRIPS = "/app/fleet/trips";
const WAYBILLS = "/app/fleet/waybills";

export const FLEET_DOCS: IDocArticle[] = [
  {
    slug: "flota",
    title: "Flota: vehículos, remolques y choferes",
    module: "fleet",
    kind: "overview",
    summary:
      "El catálogo de la flota con lo que pide la Carta Porte, vencimientos con semáforo, estados (taller, suspendido, baja) y plantilla de Excel.",
    keywords: [
      "flota",
      "vehiculo",
      "camion",
      "remolque",
      "chofer",
      "licencia",
      "poliza",
      "verificacion",
      "vencimientos",
      "taller",
    ],
    screens: [VEHICLES, TRAILERS, DRIVERS, SETTINGS],
    requires: [VEHICLES, TRAILERS, DRIVERS],
    sections: [
      {
        title: "Lo que lleva cada uno",
        body: [
          "**Vehículos:** placa, configuración vehicular SAT, peso bruto, permiso SCT, seguros (responsabilidad civil, carga, medio ambiente), verificación, propiedad o arrendamiento, capacidad en kg y m³, chofer y remolques habituales.",
          "**Remolques:** placa y subtipo SAT.",
          "**Choferes:** RFC, licencia federal con tipo y vencimiento, teléfono, **correo** (le llega el PDF de la Carta Porte), si es externo y su **usuario del ERP**, para que vea lo suyo en Mis entregas.",
          "Cada registro dice «Listo para la Carta Porte» o qué le falta, y sus vencimientos en verde, amarillo (por vencer) o rojo (vencido).",
        ],
      },
      {
        title: "Estados",
        body: "Activo, «Mandar a taller», «Suspender» (choferes) y «Dar de baja» con motivo; «Regresar a activo» o «Reactivar». Queda la fecha de cada cambio para indicadores. En la lista hay acciones en lote: baja, reactivar y cambiar de sucursal.",
      },
      {
        title: "Configuración de Flota",
        body: "Días de aviso de vencimientos, si un documento vencido bloquea o solo avisa, y códigos automáticos con prefijo. Con Carta Porte contratada, también su sección.",
      },
    ],
    links: [
      {
        module: "fleet",
        text: "Los viajes usan vehículo, remolques y chofer, y validan que estén listos y vigentes.",
        slug: "armar-un-viaje",
      },
      {
        module: "sales",
        text: "Al embarcar una entrega propia, chofer y unidad salen del viaje si no se capturan.",
        slug: "entregar-pedido",
      },
    ],
    related: ["armar-un-viaje", "importar-y-exportar"],
  },
  {
    slug: "armar-un-viaje",
    title: "Armar un viaje (Carta Porte)",
    module: "fleet",
    kind: "howto",
    summary:
      "Junta envíos de entrega propia y traspasos entre sucursales en un viaje con vehículo y chofer; confírmalo, sal a ruta, captura las horas y finalízalo.",
    keywords: [
      "viaje",
      "ruta",
      "reparto",
      "cargar camion",
      "carta porte",
      "embarque",
      "traslado",
      "paradas",
    ],
    screens: [TRIPS],
    requires: [TRIPS],
    permission: "Viajes: Armar viajes, Confirmar, Operar el viaje y Cancelar.",
    flow: {
      states: [
        { label: "Borrador", note: "Aparta la carga", tone: "neutral" },
        {
          label: "Confirmado",
          note: "Valida recursos y capacidad",
          tone: "info",
        },
        { label: "En ruta", note: "Horas reales por parada", tone: "warning" },
        { label: "Finalizado", tone: "success" },
      ],
      exits: [{ label: "Cancelado", note: "Libera la carga", tone: "error" }],
    },
    steps: [
      {
        title: "Nuevo viaje",
        body: "Flota › Viajes › Nuevo, o «Crear viaje desde este envío/traspaso» en el aviso del almacén.",
        href: `${TRIPS}?view_type=form`,
      },
      {
        title: "Elige la carga",
        body: "Sucursal que organiza, fecha y la carga disponible: envíos de entrega propia surtidos o revisados y traspasos confirmados entre sucursales de tus almacenes. Lo que elijas ya no se ofrece en otro viaje.",
      },
      {
        title: "Recursos y paradas",
        body: "Vehículo, chofer y remolques. Las paradas salen solas (recolecciones primero); ordénalas y captura hora planeada y distancia.",
      },
      {
        title: "Agrupa las Cartas Porte",
        body: "Una Carta Porte por viaje, o separada por zona o destino según la configuración; puedes mover cargas a «Carta Porte N» si se permite.",
      },
      {
        title: "Guarda y confirma",
        body: "«Guardar borrador». «Confirmar» valida carga, vehículo, chofer, seguros, vencimientos y capacidad por tramo.",
      },
      {
        title: "Opera",
        body: "«Salió a ruta», captura llegada y salida en cada parada y «Finalizar».",
      },
    ],
    faqs: [
      {
        q: "La carga ya está en otro viaje",
        a: "Una carga solo puede ir en un viaje. Quítala del otro o cancélalo.",
      },
      {
        q: "¿Puedo regresar un viaje a borrador?",
        a: "Sí, mientras no tenga Cartas Porte timbradas vigentes; si tiene, cancélalas primero.",
      },
    ],
    related: ["timbrar-carta-porte", "flota", "entregar-pedido", "traspaso"],
  },
  {
    slug: "timbrar-carta-porte",
    title: "Timbrar, mandar y cancelar la Carta Porte",
    module: "fleet",
    kind: "howto",
    summary:
      "Desde el viaje confirmado: «Revisar» muestra lo que falta, «Timbrar» genera el CFDI de traslado con complemento Carta Porte 3.1 y se manda al chofer.",
    keywords: [
      "carta porte",
      "timbrar carta porte",
      "cfdi de traslado",
      "complemento",
      "pdf al chofer",
      "cancelar carta porte",
    ],
    screens: [WAYBILLS, TRIPS],
    requires: [WAYBILLS],
    permission: "Cartas Porte: Timbrar, Cancelar y Enviar por correo.",
    sections: [
      {
        title: "Qué es",
        body: "Un CFDI de **traslado** (T) donde emisor y receptor son la empresa, a valor cero, con los clientes como destinos. La factura de la venta va aparte, con su flujo de siempre. El timbrado no mueve inventario.",
      },
    ],
    steps: [
      {
        title: "Abre el viaje confirmado",
        body: "Cada grupo tiene su encabezado con sus botones.",
        href: TRIPS,
      },
      {
        title: "Revisa",
        body: "«Revisar» lista todo lo que falta (datos del vehículo, del chofer, claves SAT, pesos, domicilios) antes de gastar un timbre.",
      },
      {
        title: "Timbra",
        body: "«Timbrar». Si el proveedor no respondió, queda «incierta» y el reintento pide confirmar; usa el mismo folio.",
      },
      {
        title: "Entrega",
        body: "PDF y XML; «Correo» al chofer (y al cliente si es de un solo destino). Puede mandarse sola al chofer al timbrar.",
      },
      {
        title: "Cancela si hace falta",
        body: "«Cancelar Carta Porte» con motivo 01, 02 o 03.",
      },
    ],
    faqs: [
      {
        q: "No me deja embarcar el envío",
        a: "La configuración pide Carta Porte timbrada para esa salida y bloquea. Timbra la del viaje o pide que la configuración solo avise.",
      },
    ],
    related: ["armar-un-viaje", "configuracion-de-carta-porte"],
  },
  {
    slug: "configuracion-de-carta-porte",
    title: "Configuración de Flota › Carta Porte",
    module: "fleet",
    kind: "howto",
    summary:
      "Agrupación, en qué salidas se exige, bloquear o avisar, capacidad por tramo, horas reales, serie y prefijos, correos y zonas.",
    keywords: [
      "configurar carta porte",
      "zonas",
      "agrupacion",
      "bloquear embarque",
    ],
    screens: [SETTINGS],
    requires: [TRIPS, WAYBILLS],
    steps: [
      {
        title: "Abre la configuración",
        body: "Flota › Configuración, sección Carta Porte.",
        href: SETTINGS,
      },
      {
        title: "Cuándo se exige",
        body: "En entregas propias, en traspasos entre sucursales o en ambos; y si salir sin ella se **bloquea** o **solo avisa**.",
      },
      {
        title: "Agrupación",
        body: "Una por viaje, por zona o por destino, y si se puede cambiar en el viaje. Las zonas se definen por estado o por inicio de CP.",
      },
      {
        title: "Lo demás",
        body: "Validar capacidad por tramo, horas reales obligatorias para finalizar, serie y prefijo de viajes, copia agrupada a clientes, PDF al chofer y XML al cliente.",
      },
    ],
    related: ["timbrar-carta-porte"],
  },
];
