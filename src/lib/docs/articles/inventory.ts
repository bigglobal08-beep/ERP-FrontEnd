import type { IDocArticle } from "../types";

const STOCK = "/app/inventory/stock";
const WAREHOUSES = "/app/inventory/warehouses";
const SETTINGS = "/app/inventory/settings";
const INVENTORY = [STOCK, WAREHOUSES, SETTINGS];
const docs = (type: string) =>
  `${STOCK}?tab=documents&view_type=form&type=${type}`;

export const INVENTORY_DOCS: IDocArticle[] = [
  {
    slug: "inventario",
    title: "Inventario: visión general",
    module: "inventory",
    kind: "overview",
    summary:
      "Almacenes y ubicaciones, existencias con kardex y costo promedio, documentos (carga inicial, traspasos, ajustes, consumo), acomodo y conteos.",
    keywords: [
      "modulo de inventario",
      "existencias",
      "stock",
      "kardex",
      "costo promedio",
      "documentos de inventario",
    ],
    screens: [STOCK],
    requires: INVENTORY,
    sections: [
      {
        title: "Las pestañas de Inventario",
        body: [
          "**Existencias:** por producto (a la mano, no disponible, apartado, disponible y valor) o por ubicación. Clic en un producto abre su **kardex**.",
          "**Documentos:** todo movimiento es un documento con folio: carga inicial, traspaso, ajuste, consumo interno y los que generan Compras y Ventas (recepción, devolución, surtido, salida…).",
          "**Por acomodar:** lo que está en la ubicación Recepción esperando su lugar.",
          "**Conteos:** inventarios físicos por almacén, ubicaciones o productos.",
        ],
      },
      {
        title: "Ideas clave",
        body: [
          "**Uso del almacén:** General (se vende), Merma, Consignación de proveedor o de cliente y Tránsito (lo maneja el sistema en traspasos entre sucursales). Solo lo General es disponible para vender.",
          "**Costo promedio** por producto en toda la empresa. Las entradas traen su costo; las salidas salen al promedio.",
          "**Trazabilidad** por producto: sin control, por lote (con caducidad) o por serie.",
          "Mientras un **conteo** está abierto, lo que cuenta no se mueve.",
          "Las listas usan tu **sucursal actual** como filtro y solo ves los almacenes que tienes permitidos.",
          "Si tu permiso oculta los **costos**, no verás costos ni valores en ninguna pantalla de Inventario.",
        ],
      },
    ],
    links: [
      {
        module: "purchases",
        text: "Recibir una orden de compra crea la entrada; devolver al proveedor, la salida.",
        slug: "recibir-mercancia",
      },
      {
        module: "sales",
        text: "El pedido aparta, el surtido mueve a Embarque y la entrega o el embarque sacan la mercancía.",
        slug: "surtir-pedido",
      },
      {
        module: "catalogs",
        text: "Del producto: trazabilidad, ubicación fija por almacén e inspección.",
        slug: "productos",
      },
      {
        module: "fleet",
        text: "Un traspaso entre sucursales puede requerir Carta Porte para enviarse.",
        slug: "armar-un-viaje",
      },
    ],
    related: [
      "almacenes-y-ubicaciones",
      "traspaso",
      "conteo-de-inventario",
      "existencias-y-kardex",
    ],
  },
  {
    slug: "almacenes-y-ubicaciones",
    title: "Dar de alta almacenes y ubicaciones",
    module: "inventory",
    kind: "howto",
    summary:
      "Cada sucursal tiene sus almacenes; un almacén puede controlar ubicaciones (racks, pasillos) organizadas en árbol.",
    keywords: [
      "nuevo almacen",
      "bodega",
      "ubicacion",
      "rack",
      "pasillo",
      "almacen de ventas",
      "recibe traspasos",
    ],
    screens: [WAREHOUSES],
    requires: [WAREHOUSES],
    permission: "Inventario (Almacenes): Crear y Editar.",
    steps: [
      {
        title: "Nuevo almacén",
        body: "Inventario › Almacenes › Nuevo. Elige la sucursal, nombre y código, y el **uso** (General, Merma, consignación…).",
        href: WAREHOUSES,
      },
      {
        title: "Marca lo que aplique",
        body: "«Almacén de ventas»: el que proponen los pedidos de esa sucursal. «Controla ubicaciones»: pide ubicación en cada movimiento. «Recibe traspasos de»: de qué almacenes acepta traspasos.",
      },
      {
        title: "Crea sus ubicaciones",
        body: "En la pestaña Ubicaciones de la ficha: árbol con buscador; agrega o edita en el diálogo, o impórtalas desde Excel.",
      },
      {
        title: "Ubicación fija por producto (opcional)",
        body: "En el producto, pestaña Inventario, se asigna su ubicación fija en cada almacén: se propone al recibir, acomodar y traspasar.",
      },
    ],
    faqs: [
      {
        q: "No puedo eliminar un almacén o una ubicación",
        a: "Tiene existencias o movimientos. Archívalo en su lugar.",
      },
    ],
    related: ["inventario", "acomodar-mercancia", "carga-inicial"],
  },
  {
    slug: "carga-inicial",
    title: "Cargar las existencias iniciales",
    module: "inventory",
    kind: "howto",
    summary:
      "Para arrancar un almacén: carga inicial capturada, desde Excel o con un conteo de carga inicial. Las entradas llevan su costo.",
    keywords: [
      "carga inicial",
      "arrancar inventario",
      "existencias iniciales",
      "subir inventario",
      "excel de inventario",
    ],
    screens: [STOCK],
    requires: [STOCK],
    permission:
      "Inventario: crear Carga inicial y ver costos (sin costos no hay carga inicial).",
    steps: [
      {
        title: "Elige la forma",
        body: "Configuración de Inventario › Carga inicial dice qué formas están permitidas: captura, Excel o conteo.",
        href: SETTINGS,
      },
      {
        title: "Captura",
        body: "Inventario › Documentos › «Carga inicial»: almacén, fecha y renglones con producto, cantidad, costo y, si aplica, ubicación, lote y caducidad o series.",
        href: docs("initial"),
      },
      {
        title: "O desde Excel",
        body: "Descarga la plantilla de carga inicial, llénala e impórtala: se revisa y muestra los errores antes de guardar. Si un producto ya tiene existencia en el almacén te avisa y pide confirmarlo, porque la carga se suma.",
      },
      {
        title: "O contando",
        body: "Inicia un conteo con propósito de carga inicial en un almacén sin existencias: lo contado entra con su costo al terminar.",
      },
      {
        title: "Confirma y aplica",
        body: "«Confirmar» y «Aplicar». A partir de aquí ya hay existencias y costo promedio.",
      },
    ],
    related: ["conteo-de-inventario", "existencias-y-kardex"],
  },
  {
    slug: "traspaso",
    title: "Hacer un traspaso entre almacenes o sucursales",
    module: "inventory",
    kind: "howto",
    summary:
      "Dentro de la sucursal se aplica de una vez; entre sucursales se envía, viaja en tránsito y la sucursal destino lo recibe. Con faltantes se crea backorder.",
    keywords: [
      "traspaso",
      "transferencia",
      "mover mercancia",
      "enviar a sucursal",
      "transito",
      "recibir traspaso",
      "backorder",
      "reacomodo",
    ],
    screens: [STOCK],
    requires: [STOCK],
    permission:
      "Inventario: crear Traspasos, Aplicar/Enviar y, en la sucursal destino, Recibir.",
    flow: {
      title: "Traspaso entre sucursales",
      states: [
        { label: "Borrador", tone: "neutral" },
        {
          label: "Confirmado",
          note: "Ya puede subir a un viaje",
          tone: "info",
        },
        { label: "En tránsito", note: "Salió de origen", tone: "warning" },
        { label: "Aplicado", note: "Recibido en destino", tone: "success" },
      ],
      exits: [{ label: "Cancelado", tone: "error" }],
    },
    steps: [
      {
        title: "Nuevo traspaso",
        body: "Inventario › Documentos › «Traspaso». Origen, destino (solo los que reciben de ese almacén) y motivo opcional.",
        href: docs("transfer"),
      },
      {
        title: "Renglones",
        body: "Producto, cantidad, ubicación de origen y la de destino (se sugiere la fija o una con existencia). El mismo almacén como destino sirve para reacomodar entre ubicaciones.",
      },
      {
        title: "Confirma y aplica o envía",
        body: "Misma sucursal: «Aplicar traspaso». Entre sucursales: «Enviar»; queda En tránsito.",
        tip: "Si la empresa pide Carta Porte en traspasos, enviarlo sin ella se bloquea o avisa según la configuración de Flota.",
      },
      {
        title: "Si no alcanza",
        body: "Aparece «No alcanza la existencia»: se envía lo disponible y lo que falta queda en un traspaso pendiente (backorder) ligado, o se cierra con motivo si la configuración lo permite.",
      },
      {
        title: "Recibe en destino",
        body: "La sucursal destino abre el traspaso y da «Recibir» con lo que llegó y su ubicación. Si no llegó todo, lo que falta sigue en tránsito en un traspaso nuevo (Por recibir) o se cierra como faltante.",
      },
    ],
    faqs: [
      {
        q: "¿Dónde veo lo que está en camino?",
        a: "En Documentos, filtro de traspasos En tránsito; y «Solo backorders y por recibir» para los pendientes.",
      },
    ],
    related: ["inventario", "armar-un-viaje"],
  },
  {
    slug: "ajuste-y-consumo",
    title: "Ajustes de inventario y consumo interno",
    module: "inventory",
    kind: "howto",
    summary:
      "Un ajuste corrige sobrantes o faltantes; el consumo interno saca mercancía para uso de la empresa. Ambos pueden pedir autorización.",
    keywords: [
      "ajuste",
      "merma",
      "faltante",
      "sobrante",
      "consumo interno",
      "uso interno",
      "autorizar ajuste",
      "salida sin existencia",
    ],
    screens: [STOCK],
    requires: [STOCK],
    permission:
      "Inventario: crear Ajustes o Consumo interno. Autorizan los usuarios de Configuración › Autorizaciones.",
    steps: [
      {
        title: "Crea el documento",
        body: "Inventario › Documentos › «Ajuste» o «Consumo interno».",
        href: docs("adjustment"),
      },
      {
        title: "Captura los renglones",
        body: "En el ajuste, cada renglón es entrada (sobrante, con costo) o salida (faltante, al costo promedio).",
      },
      {
        title: "Pide autorización",
        body: "«Pedir autorización»: queda Por autorizar. Quien está en «Autorizan ajustes» lo aplica con «Autorizar y aplicar» o lo rechaza con motivo. Nadie autoriza lo que él mismo pidió.",
      },
    ],
    related: ["conteo-de-inventario", "existencias-y-kardex"],
  },
  {
    slug: "conteo-de-inventario",
    title: "Hacer un conteo (inventario físico)",
    module: "inventory",
    kind: "howto",
    summary:
      "Inicia el conteo (todo el almacén, ubicaciones o productos), captura lo contado y termina: las diferencias generan un ajuste por autorizar.",
    keywords: [
      "conteo",
      "inventario fisico",
      "toma de inventario",
      "contar",
      "diferencias",
      "actualizar cantidades",
    ],
    screens: [STOCK],
    requires: [STOCK],
    permission: "Inventario: Conteos (crear y editar).",
    steps: [
      {
        title: "Inicia el conteo",
        body: "Inventario › Conteos › nuevo: almacén, fecha y alcance (todo, ubicaciones o productos). «Iniciar conteo» toma la foto del sistema.",
        href: `${STOCK}?tab=counts&view_type=form`,
      },
      {
        title: "Captura lo contado",
        body: "El conteo abre listo para capturar. «Agregar lo encontrado» para lo que el sistema no tenía. «Guardar conteo» las veces que quieras.",
      },
      {
        title: "Si cambiaron las existencias",
        body: "«Actualizar cantidades» vuelve a leer el sistema: actualiza la columna Sistema y agrega lo nuevo. Lo que ya contaste no cambia.",
      },
      {
        title: "Termina",
        body: "«Terminar conteo» (todo debe estar contado). Las diferencias crean un **ajuste por autorizar** con la referencia del conteo.",
      },
    ],
    faqs: [
      {
        q: "No puedo mover un producto",
        a: "Hay un conteo abierto que lo incluye. Termínalo o cancélalo.",
      },
      {
        q: "Solo hay un conteo por almacén",
        a: "Sí: un conteo abierto por almacén a la vez.",
      },
    ],
    related: ["ajuste-y-consumo", "carga-inicial"],
  },
  {
    slug: "acomodar-mercancia",
    title: "Acomodar la mercancía recibida",
    module: "inventory",
    kind: "howto",
    summary:
      "Lo recibido o liberado queda en Recepción. En Por acomodar se elige su ubicación (se sugiere la fija) y se aplica el acomodo.",
    keywords: [
      "acomodar",
      "acomodo",
      "putaway",
      "ubicacion fija",
      "recepcion",
      "guardar mercancia",
    ],
    screens: [STOCK],
    requires: [STOCK],
    permission: "Inventario: Acomodar.",
    steps: [
      {
        title: "Abre Por acomodar",
        body: "Inventario › Por acomodar. Cada renglón dice de qué documentos y órdenes viene y cuánto tiempo lleva en Recepción.",
        href: `${STOCK}?tab=putaway`,
      },
      {
        title: "Marca y elige la ubicación",
        body: "Marca los renglones, ajusta cantidad y ubicación. Se sugiere la fija o una con existencia.",
      },
      {
        title: "Guarda la ubicación fija (opcional)",
        body: "«Guardar como ubicación fija» (marcada por omisión) en productos sin ubicación fija en ese almacén.",
      },
      {
        title: "Aplica",
        body: "«Acomodar». Se crea un documento de Acomodo por almacén y la mercancía queda disponible.",
      },
    ],
    related: ["recibir-mercancia", "almacenes-y-ubicaciones"],
  },
  {
    slug: "existencias-y-kardex",
    title: "Existencias, apartados y kardex",
    module: "inventory",
    kind: "concept",
    summary:
      "Qué significa a la mano, no disponible, apartado y disponible; cómo leer el kardex y el costo promedio.",
    keywords: [
      "existencia",
      "disponible",
      "apartado",
      "a la mano",
      "kardex",
      "costo promedio",
      "valor del inventario",
      "cuanto hay",
    ],
    screens: [STOCK],
    requires: [STOCK],
    sections: [
      {
        title: "Las columnas",
        body: [
          "**A la mano:** lo que físicamente está en el almacén.",
          "**No disponible:** en Cuarentena, en Recepción (por acomodar), en almacenes que no son de venta o con lote caducado.",
          "**Apartado:** comprometido por pedidos; clic muestra cuáles.",
          "**Disponible:** lo que se puede vender hoy.",
          "**Valor:** existencia por costo promedio (si puedes ver costos).",
        ],
      },
      {
        title: "El kardex",
        body: "Cada movimiento con fecha, documento (clic para abrirlo), origen y destino con ubicación, lote o serie, cantidad y costo. El encabezado distingue los movimientos del almacén elegido del costo promedio y la existencia de toda la empresa.",
      },
      {
        title: "En la ficha del producto",
        body: "Las tarjetas dicen «Sucursal: X · Global: Y»; la pestaña Inventario desglosa por almacén.",
      },
    ],
    related: ["inventario", "productos"],
  },
  {
    slug: "configuracion-de-inventario",
    title: "Configuración de Inventario",
    module: "inventory",
    kind: "howto",
    summary:
      "Cuándo se aparta lo vendido, formas de carga inicial, quién autoriza ajustes y salidas sin existencia, faltantes en traspasos y aviso de caducidad.",
    keywords: [
      "configurar inventario",
      "reservas",
      "autorizadores",
      "caducidad",
      "faltantes",
    ],
    screens: [SETTINGS],
    requires: [SETTINGS],
    steps: [
      {
        title: "Abre la configuración",
        body: "Inventario › Configuración.",
        href: SETTINGS,
      },
      {
        title: "Reservas",
        body: "Al confirmar el pedido (lo apartado ya no está disponible para otros) o al surtir.",
      },
      {
        title: "Autorizaciones",
        body: "Quiénes autorizan ajustes y salidas sin existencia. Vacío = nadie.",
      },
      {
        title: "Traspasos",
        body: "Qué se propone cuando no alcanza al enviar y si se permite cerrar faltantes sin pendiente; lo mismo al recibir incompleto.",
      },
      {
        title: "Lotes",
        body: "Con cuántos días de anticipación avisar lotes por caducar.",
      },
    ],
    related: ["ajuste-y-consumo", "traspaso"],
  },
];
