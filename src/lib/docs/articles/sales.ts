import type { IDocArticle } from "../types";

const QUOTES = "/app/sales/quotations";
const ORDERS = "/app/sales/orders";
const SHIPMENTS = "/app/sales/shipments";
const RETURNS = "/app/sales/returns";
const LOGISTICS = "/app/sales/logistics";
const MY_DELIVERIES = "/app/sales/my-deliveries";
const SETTINGS = "/app/sales/settings";
const SALES = [QUOTES, ORDERS, SHIPMENTS, LOGISTICS, MY_DELIVERIES, RETURNS, SETTINGS];

export const SALES_DOCS: IDocArticle[] = [
  {
    slug: "ventas",
    title: "Ventas: visión general",
    module: "sales",
    kind: "overview",
    summary:
      "De la cotización al cliente satisfecho: cotizaciones, pedidos, surtido y envíos, devoluciones y su configuración.",
    keywords: [
      "modulo de ventas",
      "vender",
      "cotizaciones",
      "pedidos",
      "envios",
    ],
    screens: [QUOTES, ORDERS],
    requires: SALES,
    flow: {
      title: "El camino de una venta",
      states: [
        { label: "Cotización", note: "Borrador o Enviada", tone: "neutral" },
        {
          label: "Pedido confirmado",
          note: "Aparta existencias",
          tone: "info",
        },
        {
          label: "Surtido y envío",
          note: "Por surtir → Revisado → Entregado",
          tone: "info",
        },
        { label: "Facturado", note: "Parcial o total", tone: "success" },
      ],
      exits: [
        {
          label: "Cancelado",
          note: "Solo si no tiene surtidos",
          tone: "error",
        },
      ],
    },
    sections: [
      {
        title: "Las pantallas",
        body: [
          "**Cotizaciones:** lo que se ofrece al cliente. Se puede enviar por correo y al confirmarla pasa a Pedidos con el mismo documento.",
          "**Pedidos:** lo que el cliente ya pidió. Muestra lo apartado, surtido, salido, entregado y facturado por renglón, y sus envíos y facturas.",
          "**Surtido y envíos:** el trabajo del almacén, en pestañas Por surtir, En proceso y Todos los envíos.",
          "**Devoluciones:** lo que el cliente regresó, con su inspección.",
          "**Configuración:** vigencia, tope de descuento, lista por defecto, formas de envío y servicios.",
        ],
      },
      {
        title: "Columnas que ayudan a dar seguimiento",
        body: [
          "**Días:** en cotizaciones, contra la vigencia; en pedidos, contra la fecha de entrega («Faltan N días», «Hoy», «Atrasado»).",
          "**Almacén:** la etapa del pedido en el almacén (Por surtir, Surtiendo, Surtido · por revisar, Revisado, En ruta, Entregado…).",
          "Filtros útiles: vencidas, por surtir, atrasados, backorder, Mis clientes y Mis ventas.",
        ],
      },
    ],
    links: [
      {
        module: "catalogs",
        text: "Del cliente salen la lista de precios, el crédito, el vendedor, los datos fiscales, la forma de envío y la dirección.",
        slug: "clientes",
      },
      {
        module: "inventory",
        text: "Confirmar aparta existencias; surtir y entregar las mueven y las sacan del almacén.",
        slug: "surtir-pedido",
      },
      {
        module: "invoicing",
        text: "Lo entregado se factura desde el pedido o desde Facturación.",
        slug: "facturar-un-pedido",
      },
      {
        module: "fleet",
        text: "Las entregas propias pueden requerir Viaje y Carta Porte antes de embarcar.",
        slug: "armar-un-viaje",
      },
    ],
    related: [
      "crear-cotizacion",
      "confirmar-pedido",
      "surtir-pedido",
      "entregar-pedido",
    ],
  },
  {
    slug: "crear-cotizacion",
    title: "Crear una cotización",
    module: "sales",
    kind: "howto",
    summary:
      "Elige al cliente, agrega productos con su lista de precios y guarda. Se puede mandar por correo con su PDF.",
    keywords: [
      "cotizar",
      "nueva cotizacion",
      "presupuesto",
      "precio al cliente",
      "propuesta",
    ],
    screens: [QUOTES],
    requires: [QUOTES],
    permission: "Ventas: Crear (y la acción Enviar por correo para mandarla).",
    before: [
      "El cliente y los productos dados de alta, con sus precios de venta.",
      "Un almacén de ventas en tu sucursal (Inventario › Almacenes, casilla «Almacén de ventas»).",
    ],
    steps: [
      {
        title: "Abre una cotización nueva",
        body: "En Ventas › Cotizaciones da clic en «Nueva cotización».",
        href: `${QUOTES}?view_type=form`,
      },
      {
        title: "Elige al cliente",
        body: "Escribe su código, nombre o RFC. Se proponen su lista de precios, condición de pago, forma y método de pago, uso de CFDI, forma de envío y dirección. El vendedor es el asignado al cliente y **Atendió** eres tú.",
      },
      {
        title: "Agrega los productos",
        body: "En «Agregar producto» escribe el SKU o el nombre. Se proponen la cantidad 1 y el precio de la lista del cliente para esa cantidad. La columna **Disponible** dice cuánto hay en el almacén de la venta.",
        tip: "Si escribes otro precio, el renglón dice «Libre». Un precio debajo de la lista o del costo, o un descuento mayor al tope, pide autorización.",
      },
      {
        title: "Revisa la entrega",
        body: "Forma de envío y, si es entrega propia o paquetería, la dirección de entrega. Marca «No requiere factura» si es venta de mostrador que irá en la factura global.",
      },
      {
        title: "Guarda",
        body: "«Guardar cotización». Queda en Borrador con su folio de cotización y su vigencia (la de Configuración de Ventas).",
      },
      {
        title: "Mándala al cliente",
        body: "«Enviar por correo» propone el contacto principal y el correo del cliente y adjunta el PDF. Después usa «Marcar como enviada» para llevar el control.",
      },
    ],
    faqs: [
      {
        q: "La cotización venció, ¿qué hago?",
        a: "Usa «Actualizar precios y vigencia»: vuelve a tomar los precios de lista de hoy y extiende la vigencia. Una cotización vencida no se confirma.",
      },
      {
        q: "¿Puedo capturar muchas cotizaciones de un Excel?",
        a: "Sí: en el engrane de la lista de Cotizaciones están la plantilla, Importar y Exportar. Primero se revisa el archivo y se muestran los errores; nada se guarda hasta confirmar.",
      },
      {
        q: "No puedo cambiar el precio",
        a: "Tu permiso deja el precio de solo lectura: solo puedes elegir precios de lista.",
      },
    ],
    related: [
      "precios-descuentos-y-autorizaciones",
      "confirmar-pedido",
      "enviar-documentos-por-correo",
    ],
  },
  {
    slug: "confirmar-pedido",
    title: "Confirmar una cotización como pedido",
    module: "sales",
    kind: "howto",
    summary:
      "Al confirmar, la cotización se vuelve pedido, toma folio de pedido, aparta existencias y entra a Por surtir. Revisa el crédito del cliente.",
    keywords: [
      "confirmar pedido",
      "convertir cotizacion",
      "pedido de venta",
      "apartar",
      "credito",
      "limite de credito",
      "liberar credito",
    ],
    screens: [ORDERS, QUOTES],
    requires: [QUOTES, ORDERS],
    permission:
      "Ventas: la acción Confirmar. Para pasar el límite de crédito, Liberar crédito.",
    steps: [
      {
        title: "Abre la cotización",
        body: "Debe estar en Borrador o Enviada y no estar vencida.",
        href: QUOTES,
      },
      {
        title: "Confirma",
        body: "«Confirmar pedido» y acepta. Se revisan los renglones, la dirección de entrega (si la forma de envío la pide) y el crédito.",
      },
      {
        title: "Si rebasa el crédito",
        body: "Si el cliente tiene saldo vencido o el pedido pasa su límite de crédito, el sistema lo dice con los importes. Quien tiene **Liberar crédito** puede «Liberar y confirmar»; queda registrado quién lo liberó.",
      },
      {
        title: "Lo que pasa al confirmar",
        body: "El documento pasa a Pedidos, se aparta la existencia del almacén de la venta (si Configuración de Inventario aparta al confirmar; la otra opción es apartar al surtir) y aparece en Surtido y envíos › Por surtir. Si no alcanza, lo que falta queda como **backorder**; cuando llegue mercancía usa «Apartar lo que falta».",
        href: ORDERS,
      },
    ],
    faqs: [
      {
        q: "¿Se puede cancelar un pedido?",
        a: "Sí, con motivo, mientras no tenga surtidos. Si ya se surtió algo, primero se resuelve el envío (rechazo o devolución).",
      },
      {
        q: "¿Qué es «Apartar lo que falta»?",
        a: "Vuelve a intentar apartar las cantidades que no alcanzaron al confirmar, con la existencia de ahora.",
      },
    ],
    related: ["surtir-pedido", "clientes", "crear-cotizacion"],
  },
  {
    slug: "surtir-pedido",
    title: "Surtir un pedido",
    module: "sales",
    kind: "howto",
    summary:
      "En Por surtir, toma el pedido, palomea cada partida con de dónde y cuánto, y termina el surtido: se crea el envío y la mercancía pasa a Embarque.",
    keywords: [
      "surtir",
      "picking",
      "preparar pedido",
      "tomar pedido",
      "almacenista",
      "por surtir",
    ],
    screens: [SHIPMENTS],
    requires: [SHIPMENTS],
    permission:
      "Ventas (Surtido y envíos): Surtir. «Reasignar surtido» para quitarle un pedido a otro almacenista.",
    steps: [
      {
        title: "Abre Por surtir",
        body: "Ventas › Surtido y envíos, pestaña «Por surtir» (el número son los pedidos pendientes de tu sucursal). Cada pedido muestra cliente, forma de envío, quién atendió, la entrega y su avance. Filtra por «Sin tomar» o «Surtiendo».",
        href: SHIPMENTS,
      },
      {
        title: "Toma el pedido",
        body: "«Tomar pedido» lo deja a tu nombre para que nadie más lo surta a la vez. Si otra persona lo tiene, quien tiene Reasignar surtido puede usar «Quedármelo».",
      },
      {
        title: "Palomea las partidas",
        body: "«Surtir» abre el palomeo: por partida eliges de qué ubicación sale y cuánto (hasta lo pendiente o lo que hay en esa ubicación); en productos por serie, las series. Cada palomeo se guarda al momento: puedes cerrar y seguir después.",
      },
      {
        title: "Termina el surtido",
        body: "«Terminar surtido» crea el envío con lo palomeado y mueve la mercancía a **Embarque**. Lo que falte sigue en Por surtir. Surtió queda a tu nombre.",
      },
    ],
    faqs: [
      {
        q: "¿Quién queda como Surtió?",
        a: "El usuario de la sesión. No se elige de una lista.",
      },
      {
        q: "Surtí de más o de la ubicación equivocada",
        a: "Quien revisa puede «Rechazar» el surtido con motivo: regresa a Por surtir y se vuelve a surtir.",
      },
    ],
    related: ["entregar-pedido", "inventario", "confirmar-pedido"],
  },
  {
    slug: "entregar-pedido",
    title: "Revisar, embarcar y entregar un envío",
    module: "sales",
    kind: "howto",
    summary:
      "Las etapas del envío dependen de la forma de envío: mostrador se revisa y entrega; recoger pasa por Listo; entrega propia y paquetería se embarcan.",
    keywords: [
      "revisar pedido",
      "embarcar pedido",
      "entregar pedido",
      "envio",
      "despachar",
      "chofer",
      "guia",
      "paqueteria",
      "recoger",
      "mostrador",
    ],
    screens: [SHIPMENTS],
    requires: [SHIPMENTS],
    permission: "Ventas (Surtido y envíos): las acciones de cada etapa.",
    flow: {
      title: "Etapas del envío",
      states: [
        { label: "Surtido", tone: "info" },
        { label: "Revisado", note: "Otra persona revisa", tone: "info" },
        {
          label: "Listo / Embarcado",
          note: "Según la forma de envío",
          tone: "warning",
        },
        { label: "Entregado", note: "Con quién recibió", tone: "success" },
      ],
      exits: [
        { label: "Rechazado", note: "Regresa a Por surtir", tone: "error" },
      ],
    },
    steps: [
      {
        title: "Abre el envío",
        body: "En la pestaña «En proceso» de Surtido y envíos. La barra de arriba dice sus etapas y la línea de tiempo quién hizo cada una.",
        href: `${SHIPMENTS}?tab=active`,
      },
      {
        title: "Revisa",
        body: "«Revisar lo surtido» → «Revisado», o «Rechazar» con motivo. Quien surtió no revisa su propio surtido, salvo que Configuración de Ventas lo permita.",
      },
      {
        title: "Según la forma de envío",
        body: "**Mostrador:** pasa directo a entregar. **El cliente recoge:** «Listo para recoger». **Entrega propia o paquetería:** «Embarcar» con el chofer y la unidad o la paquetería y la guía; aquí sale del inventario.",
        tip: "Si la empresa tiene Carta Porte y la pide para entregas, embarcar sin su Carta Porte timbrada se bloquea o avisa según la configuración. El aviso ofrece «Crear viaje desde este envío».",
      },
      {
        title: "Entrega",
        body: "«Entregar al cliente» con el nombre de quien recibió. En mostrador y recoger, aquí sale del inventario. El pedido suma lo entregado y queda listo para facturar.",
      },
    ],
    faqs: [
      {
        q: "El chofer regresó sin entregar",
        a: "Ver [[entrega-fallida|Entrega fallida]].",
      },
      {
        q: "¿Dónde veo todo lo que pasó con un pedido?",
        a: "En el botón de bitácora del pedido o del envío: estados, quién tomó y surtió, revisiones, embarques con chofer y guía, rechazos, entregas fallidas y devoluciones.",
      },
    ],
    related: [
      "entrega-fallida",
      "devolucion-de-cliente",
      "facturar-un-pedido",
      "armar-un-viaje",
    ],
  },
  {
    slug: "logistica",
    title: "Programar entregas y recolecciones (Logística)",
    module: "sales",
    kind: "howto",
    summary:
      "El tablero del día: qué falta por programar, quién lo lleva, qué va en ruta y qué ya se realizó.",
    keywords: [
      "logistica",
      "monitor de entregas",
      "recolecciones",
      "mandadito",
      "paqueteria interna",
      "chofer",
      "ruta",
      "reprogramar entrega",
    ],
    screens: [LOGISTICS],
    requires: [LOGISTICS],
    permission:
      "Ventas (Logística): Programar, Salir a ruta, Realizada, No realizada y Cancelar. No muestra precios.",
    flow: {
      title: "Estados de la visita",
      states: [
        { label: "Por programar", tone: "neutral" },
        { label: "Programada", note: "Fecha y chofer", tone: "info" },
        { label: "En ruta", note: "Cuenta una salida", tone: "warning" },
        { label: "Realizada", note: "Con quién recibió", tone: "success" },
      ],
      exits: [
        {
          label: "No realizada",
          note: "Con motivo; se reprograma",
          tone: "error",
        },
        { label: "Cancelada", note: "Con motivo", tone: "neutral" },
      ],
    },
    steps: [
      {
        title: "Abre el tablero",
        body: "Los pedidos con entrega propia ya surtidos, los traspasos entre sucursales confirmados y las órdenes de compra que recogemos aparecen solos. Los envíos por paquetería externa no aparecen.",
        href: LOGISTICS,
      },
      {
        title: "Solicita lo que no sale de un documento",
        body: "«Solicitar visita» sirve para mandaditos y paquetería interna: elige si se lleva o se recoge, a dónde y qué.",
      },
      {
        title: "Programa",
        body: "Elige la fecha, el horario, el vehículo y el chofer. Si la empresa tiene Flota, salen solo los registrados ahí; al elegir el vehículo se propone su chofer habitual. Si después cambias la fecha o el horario, se pide el motivo.",
      },
      {
        title: "Salir a ruta",
        body: "Si es un envío, queda embarcado en Surtido y envíos y su mercancía sale del almacén. Antes tiene que estar revisado.",
      },
      {
        title: "Cierra la visita",
        body: "«Realizada» con quién recibió, o «No realizada» con el motivo. En un envío no realizado la mercancía regresa a Embarque y la visita se puede reprogramar.",
      },
    ],
    faqs: [
      {
        q: "¿Y si embarco o entrego desde Surtido y envíos?",
        a: "El tablero lo sigue: la visita cambia de estado sola.",
      },
      {
        q: "¿Por qué un traspaso no tiene «Salir a ruta»?",
        a: "Aquí solo se programa. Se envía y se recibe desde Inventario, y el tablero lo sigue.",
      },
      {
        q: "¿Cómo pido recoger con un proveedor?",
        a: "En la orden de compra marca «La recogemos nosotros». Al confirmarla aparece en Recolecciones con lo que falta por recibir y se cierra sola al recibir en Compras. Si llega solo una parte, aparece otra visita con el resto.",
      },
      {
        q: "¿Y recoger una devolución con el cliente?",
        a: "En el envío entregado usa «Pedir recolección». Se cierra sola cuando registras ahí la «Devolución del cliente».",
      },
      {
        q: "¿Dónde veo cuántos envíos hizo cada chofer?",
        a: "En la pestaña «Bitácora»: por chofer y día, sus envíos, recolecciones y mandaditos, la primera salida, la última entrega y los kilómetros. Se exporta a Excel.",
      },
      {
        q: "¿De dónde salen los kilómetros?",
        a: "Del odómetro que captura el chofer en Mis entregas al salir y al terminar. En la Bitácora también se puede capturar o corregir.",
      },
      {
        q: "¿Se ve la entrega desde el pedido o la orden de compra?",
        a: "Sí: la ficha trae el recorrido completo de Logística, con su estado, chofer, historial, fotos y firma.",
      },
      {
        q: "¿Dónde veo cómo vamos?",
        a: "En la pestaña «Indicadores»: realizadas, a tiempo, al primer intento, motivos y por chofer, en el periodo que elijas.",
      },
      {
        q: "¿Puedo cancelar la visita de un pedido?",
        a: "No: se cancela con su envío. La de una orden de compra se quita en la orden. Desde aquí se cancelan mandaditos, paquetería interna y recolecciones de devoluciones.",
      },
    ],
    related: [
      "mis-entregas",
      "entregar-pedido",
      "entrega-fallida",
      "armar-un-viaje",
    ],
  },
  {
    slug: "mis-entregas",
    title: "Mis entregas (para el chofer)",
    module: "sales",
    kind: "howto",
    summary:
      "El chofer ve en su celular lo que le toca, marca su salida y cierra cada visita con fotos y firma.",
    keywords: [
      "chofer",
      "repartidor",
      "celular",
      "foto de entrega",
      "firma de entrega",
      "evidencia",
      "ubicacion",
    ],
    screens: [MY_DELIVERIES],
    requires: [MY_DELIVERIES],
    permission:
      "Ventas (Mis entregas): solo ve las visitas que tiene asignadas, sin precios.",
    steps: [
      {
        title: "Abre Mis entregas",
        body: "Desde el navegador del celular, con tu usuario del ERP. Cuando te asignan o te cambian una visita, llega un aviso a la campana.",
        href: MY_DELIVERIES,
      },
      {
        title: "Sal a ruta",
        body: "«Cómo llegar» abre el mapa y «Llamar» marca al contacto. Al salir, toca «Salir a ruta».",
      },
      {
        title: "Cierra la visita",
        body: "«Entregado» (o «Ya se recogió»): quién recibió, fotos y firma. Las fotos se suben al tomarlas. Si no se pudo, «No se pudo» con el motivo.",
        tip: "Si el celular pide permiso de ubicación y lo aceptas, queda guardado dónde se marcó la salida y el cierre. Sin permiso también se puede cerrar.",
      },
    ],
    faqs: [
      {
        q: "No me aparece ninguna visita",
        a: "Pide que te liguen como chofer: en Flota › Choferes, campo «Usuario del ERP».",
      },
      {
        q: "¿Cómo encuentro una visita?",
        a: "Busca por cliente, domicilio, folio o producto, o filtra por estado, por entregar o recoger y por tipo.",
      },
      {
        q: "¿Cómo registro el kilometraje?",
        a: "En «Kilometraje de hoy»: lo que marca el odómetro al salir y, al terminar, el final.",
      },
      {
        q: "¿La foto y la firma son obligatorias?",
        a: "Solo si la empresa las exige en Configuración de Ventas › Entregas.",
      },
      {
        q: "Recogí la mercancía y sigue en ruta",
        a: "Es correcto: queda realizada cuando el almacén la recibe en Compras o registra la devolución.",
      },
    ],
    related: ["logistica", "entregar-pedido"],
  },
  {
    slug: "entrega-fallida",
    title: "Registrar una entrega fallida",
    module: "sales",
    kind: "howto",
    summary:
      "Si un envío embarcado no se pudo entregar, «No entregado» regresa la mercancía a Embarque al costo de la salida y el envío vuelve a Revisado para reintentarlo.",
    keywords: [
      "no entregado",
      "no se entrego",
      "regreso",
      "cliente cerrado",
      "reintento",
      "rechazo del cliente",
    ],
    screens: [SHIPMENTS],
    requires: [SHIPMENTS],
    permission: "Ventas (Surtido y envíos): No entregado.",
    steps: [
      {
        title: "Abre el envío embarcado",
        body: "Solo un envío en «Embarcado · por entregar» puede marcarse como no entregado.",
        href: `${SHIPMENTS}?tab=active`,
      },
      {
        title: "Marca «No entregado»",
        body: "Escribe el motivo (cliente cerrado, dirección incorrecta…). Quien lo recibe de regreso es el usuario de la sesión.",
      },
      {
        title: "Qué pasa",
        body: "Se crea un documento de **Entrega fallida** que regresa la mercancía a Embarque al costo con el que salió. El envío vuelve a Revisado, sigue apartado para el pedido y lleva la etiqueta «No entregado».",
      },
      {
        title: "Reintenta",
        body: "Vuelve a «Embarcar» y «Entregar». En la lista de envíos, el filtro «Incidencias › Con entrega fallida» los muestra todos.",
      },
    ],
    related: ["entregar-pedido", "devolucion-de-cliente"],
  },
  {
    slug: "devolucion-de-cliente",
    title: "Registrar una devolución del cliente",
    module: "sales",
    kind: "howto",
    summary:
      "Desde un envío entregado se registra lo que el cliente regresa; entra a Cuarentena y se libera o se manda a Merma. Después se hace la nota de crédito.",
    keywords: [
      "devolucion",
      "regresar mercancia",
      "garantia",
      "cuarentena",
      "merma",
      "cliente devolvio",
    ],
    screens: [RETURNS, SHIPMENTS],
    requires: [RETURNS, SHIPMENTS],
    permission:
      "Ventas: Devolución del cliente para registrarla e Inspeccionar para liberar o mandar a merma.",
    steps: [
      {
        title: "Abre el envío entregado",
        body: "Desde el pedido (sección Envíos) o desde Surtido y envíos › Todos los envíos.",
        href: `${SHIPMENTS}?tab=all`,
      },
      {
        title: "Si hay que ir por ella",
        body: "«Pedir recolección»: qué se recoge, por qué y para cuándo. Queda por programar en Logística. Si el cliente la trae, sáltate este paso.",
      },
      {
        title: "Registra la devolución",
        body: "«Devolución del cliente»: por partida, la cantidad (o las series) y su **motivo**, de los que define Configuración de Ventas. Las notas son de toda la devolución. «Registrar devolución».",
      },
      {
        title: "Inspecciona",
        body: "En Ventas › Devoluciones abre la devolución. Lo devuelto está en Cuarentena: por renglón «Liberar» (regresa a Recepción para acomodarse y venderse) o «Merma» con motivo.",
        href: RETURNS,
      },
      {
        title: "Haz la nota de crédito",
        body: "Si ya estaba facturado, en la factura usa «Nota de crédito» › Por devolución y elige esta devolución: llena las cantidades. Ver [[nota-de-credito|Nota de crédito]].",
      },
    ],
    links: [
      {
        module: "inventory",
        text: "La devolución crea un documento Devolución de cliente; liberar lo manda a Recepción y merma al almacén de Merma.",
        slug: "acomodar-mercancia",
      },
      {
        module: "invoicing",
        text: "La nota de crédito por devolución resta del saldo de la factura.",
        slug: "nota-de-credito",
      },
    ],
    related: ["entregar-pedido", "nota-de-credito"],
  },
  {
    slug: "precios-descuentos-y-autorizaciones",
    title: "Precios, descuentos, autorizaciones y retenciones en la venta",
    module: "sales",
    kind: "concept",
    summary:
      "Cómo se propone el precio de cada renglón, cuándo se pide autorización de precio o descuento y cómo entran las retenciones del cliente.",
    keywords: [
      "precio",
      "lista de precios",
      "precio libre",
      "descuento",
      "autorizar precio",
      "autorizar descuento",
      "retencion",
      "costo",
      "margen",
    ],
    screens: [ORDERS, QUOTES],
    requires: [QUOTES, ORDERS],
    sections: [
      {
        title: "De dónde sale el precio",
        body: [
          "Cada producto tiene precios por **lista** y cantidad mínima (Público, Mayoreo…). El cliente tiene su lista; si no tiene, se usa la de Configuración de Ventas y, si tampoco hay, la primera del producto.",
          "Al cambiar la cantidad, si alcanza la cantidad mínima de otro precio de la misma lista, se usa ese.",
          "Puedes elegir otra lista en la columna «Lista» o escribir el precio: el renglón queda como «Libre». Tu permiso puede dejar el precio en solo lectura.",
          "En pedidos en dólares, los precios de lista en pesos se convierten con el tipo de cambio del pedido.",
        ],
      },
      {
        title: "Cuándo se pide autorización",
        body: [
          "**Autorizar precio:** precio libre debajo del de la lista del cliente, o precio final debajo del costo promedio.",
          "**Autorizar descuento:** descuento arriba del tope de Configuración de Ventas.",
          "Si quien guarda tiene esa acción, el renglón queda autorizado a su nombre. Si no, el sistema no deja guardar y dice qué falta: pide a quien tenga la acción que lo guarde.",
          "Al «Actualizar precios y vigencia» las autorizaciones se vuelven a revisar.",
        ],
      },
      {
        title: "Retenciones del cliente",
        body: "Si el cliente retiene impuestos (ISR, IVA) en su ficha fiscal, en los renglones nuevos se agregan solas: solo en servicios, o en todos los renglones si Configuración de Ventas así lo dice. Se ven en la columna Impuestos y restan del total antes de guardar.",
      },
    ],
    related: [
      "crear-cotizacion",
      "productos",
      "clientes",
      "configuracion-de-ventas",
    ],
  },
  {
    slug: "configuracion-de-ventas",
    title: "Configuración de Ventas",
    module: "sales",
    kind: "howto",
    summary:
      "Vigencia de cotizaciones, tope de descuento, lista por defecto, si quien surte puede revisar, formas de envío y venta de servicios.",
    keywords: [
      "configurar ventas",
      "motivos de devolucion",
      "vigencia",
      "tope de descuento",
      "formas de envio",
      "servicios",
      "revisar quien surtio",
    ],
    screens: [SETTINGS],
    requires: [SETTINGS],
    permission: "Ventas: Configuración (editar).",
    steps: [
      {
        title: "Abre la configuración",
        body: "Ventas › Configuración.",
        href: SETTINGS,
      },
      {
        title: "Ajusta lo general",
        body: "**Vigencia** de las cotizaciones en días, **tope de descuento** sin autorización, **lista de precios por defecto** para clientes sin lista, **exigir lista de precios** (no se cotiza a un cliente sin lista ni un producto sin precio en ella) y «Puede revisar quien surtió».",
      },
      {
        title: "Formas de envío",
        body: "Cada forma de envío es de un tipo: Mostrador, El cliente recoge, Entrega propia o Paquetería. El tipo decide las etapas del envío y si se pide dirección. Marca una como predeterminada.",
      },
      {
        title: "Motivos de devolución",
        body: "Los que se eligen en cada partida al registrar una devolución del cliente. Agrega los tuyos; uno que ya se usó se archiva, no se quita.",
      },
      {
        title: "Entregas",
        body: "Si el chofer debe tomar **foto** o pedir **firma** para cerrar, y si se le **avisa al cliente** por correo cuando su pedido va en camino (plantilla «Pedido en camino»).",
      },
      {
        title: "Servicios",
        body: "Activa «Vender servicios» para ofrecer productos de tipo servicio. Elige cuándo se facturan (al confirmar o al marcarlos realizados) y a qué renglones van las retenciones del cliente (solo servicios o todos).",
      },
    ],
    related: [
      "vender-servicios",
      "entregar-pedido",
      "precios-descuentos-y-autorizaciones",
    ],
  },
  {
    slug: "vender-servicios",
    title: "Vender servicios (mano de obra, instalación)",
    module: "sales",
    kind: "concept",
    summary:
      "Los servicios no se surten ni salen de almacén: se marcan como realizados en el pedido y se facturan según la configuración.",
    keywords: [
      "servicio",
      "mano de obra",
      "instalacion",
      "reparacion",
      "servicios realizados",
    ],
    screens: [ORDERS],
    requires: [ORDERS],
    sections: [
      {
        title: "Cómo funciona",
        body: [
          "Un producto de tipo **Servicio** se agrega al pedido igual que cualquier otro, pero no aparta ni surte existencias.",
          "En el pedido confirmado aparece «Servicios realizados (n)»: al marcarlos queda la fecha y quién lo hizo.",
          "Se facturan al confirmar el pedido o hasta marcarlos realizados, según Configuración de Ventas.",
          "Si el cliente retiene impuestos, por omisión la retención va solo en los servicios.",
        ],
      },
    ],
    related: ["configuracion-de-ventas", "facturar-un-pedido"],
  },
];
