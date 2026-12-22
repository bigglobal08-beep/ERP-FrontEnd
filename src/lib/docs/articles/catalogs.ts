import type { IDocArticle } from "../types";

const PRODUCTS = "/app/products/products";
const UOM = "/app/products/uom";
const TAXES = "/app/products/taxes";
const CLIENTS = "/app/clients/clients";
const SUPPLIERS = "/app/suppliers/suppliers";

export const CATALOG_DOCS: IDocArticle[] = [
  {
    slug: "productos",
    title: "Dar de alta y mantener productos",
    module: "catalogs",
    kind: "howto",
    summary:
      "Nombre, tipo, SKU, imágenes, unidades, precios por lista, impuestos, clave SAT, trazabilidad e inspección. Su ficha muestra existencias y el historial de compras y ventas.",
    keywords: [
      "producto nuevo",
      "alta de producto",
      "articulo",
      "sku",
      "precio de venta",
      "clave sat",
      "imagenes",
      "codigo de barras",
      "lote",
      "serie",
    ],
    screens: [PRODUCTS],
    requires: [PRODUCTS],
    permission:
      "Productos: Crear y Editar. Los campos pueden estar ocultos o en solo lectura por permiso.",
    steps: [
      {
        title: "Nuevo producto",
        body: "Productos › Nuevo.",
        href: `${PRODUCTS}?view_type=form`,
      },
      {
        title: "Información general",
        body: "Nombre, **tipo** (bien o servicio), SKU, código de barras, descripción y hasta 5 imágenes (la primera es la principal).",
      },
      {
        title: "Clasificación",
        body: "Categoría, marca, familia (para agrupar presentaciones de un mismo producto) y etiquetas.",
      },
      {
        title: "Unidades",
        body: "Unidad base, de compra y de venta, empaques y **peso y medidas** (el peso sirve para la Carta Porte).",
      },
      {
        title: "Precios de venta",
        body: "Renglones por lista con cantidad mínima y precio. El primero es el «Precio de venta» que se ve en la lista. La columna «Con impuestos» es de referencia.",
      },
      {
        title: "Inventario",
        body: "Control (sin control, lote o serie), «Controla caducidad» y vida útil, «Requiere inspección de calidad» y ubicación fija por almacén. Abajo, las existencias por almacén.",
      },
      {
        title: "Contabilidad",
        body: "Objeto de impuesto, impuestos de venta y de compra, política de facturación y **clave de producto SAT** (busca mientras escribes; sin escribir propone las más usadas).",
      },
    ],
    sections: [
      {
        title: "Pestañas Compras y Ventas",
        body: "Si tienes esos módulos: lo que está por llegar (órdenes confirmadas) y por salir (pedidos confirmados), y el historial desde la **facturación** (facturas de proveedor confirmadas y facturas a clientes timbradas), los últimos 100 en tus almacenes.",
      },
    ],
    faqs: [
      {
        q: "¿Puedo cargar muchos productos de un Excel?",
        a: "Sí, ver [[importar-y-exportar|Importar y exportar con Excel]].",
      },
      {
        q: "No puedo eliminar un producto",
        a: "Ya tiene movimientos o documentos. Archívalo: deja de ofrecerse sin perder su historia.",
      },
    ],
    related: [
      "unidades-e-impuestos",
      "importar-y-exportar",
      "existencias-y-kardex",
    ],
  },
  {
    slug: "unidades-e-impuestos",
    title: "Unidades de medida e impuestos",
    module: "catalogs",
    kind: "concept",
    summary:
      "Las unidades se agrupan por categoría con su equivalencia; los impuestos (IVA, IEPS, exentos, retenciones) se definen una vez y se asignan a los productos y clientes.",
    keywords: [
      "unidad de medida",
      "kg",
      "pieza",
      "caja",
      "equivalencia",
      "impuesto",
      "iva",
      "ieps",
      "exento",
      "tasa",
      "cuota",
      "retencion",
    ],
    screens: [UOM, TAXES],
    requires: [UOM, TAXES],
    sections: [
      {
        title: "Unidades de medida",
        body: [
          "Cada categoría (peso, volumen, piezas…) tiene una referencia y las demás con su factor: «1 g = 0.001 kg».",
          "La categoría y el factor se bloquean en la referencia y en las unidades que ya se usan.",
        ],
      },
      {
        title: "Impuestos",
        body: [
          "La **tasa** se captura en porcentaje (16), la **cuota** en pesos por unidad y el **exento** sin tasa.",
          "Tipo traslado (IVA, IEPS) o **retención** (ISR, IVA retenido). Las retenciones se asignan al cliente que las hace.",
          "La primera vez se cargan IVA 16 %, 8 %, 0 %, exento y las retenciones comunes.",
          "Los datos fiscales de un impuesto se bloquean si ya lo usan productos.",
        ],
      },
    ],
    related: ["productos", "clientes", "precios-descuentos-y-autorizaciones"],
  },
  {
    slug: "clientes",
    title: "Dar de alta y mantener clientes",
    module: "catalogs",
    kind: "howto",
    summary:
      "Datos generales, fiscales (para facturar), ventas y crédito, contactos y domicilios de entrega. Lo que captures aquí se propone en cada pedido.",
    keywords: [
      "cliente nuevo",
      "alta de cliente",
      "rfc",
      "credito",
      "limite de credito",
      "domicilio de entrega",
      "contacto",
      "vendedor",
      "retenciones del cliente",
    ],
    screens: [CLIENTS],
    requires: [CLIENTS],
    permission: "Clientes: Crear y Editar.",
    steps: [
      {
        title: "Nuevo cliente",
        body: "Clientes › Nuevo. El código se pone solo.",
        href: `${CLIENTS}?view_type=form`,
      },
      {
        title: "Información general",
        body: "Nombre, nombre comercial, actividad, etiquetas y domicilio.",
      },
      {
        title: "Datos fiscales",
        body: "RFC, razón social, régimen, CP fiscal, uso de CFDI y **retenciones que hace el cliente**. Sin esto no se le puede facturar.",
      },
      {
        title: "Ventas y crédito",
        body: "Lista de precios, vendedor, días y límite de crédito, forma y método de pago (con crédito se sugiere PPD) y forma de envío preferida. Cambiar el crédito pide motivo y queda en su historial.",
      },
      {
        title: "Contactos y domicilios",
        body: "Contactos con uno principal (recibe los correos) y domicilios de entrega con uno por omisión.",
      },
    ],
    faqs: [
      {
        q: "Me avisa que el RFC ya existe",
        a: "Hay otro cliente con ese RFC. Puede ser correcto (sucursales de un mismo cliente) o un duplicado.",
      },
    ],
    related: ["confirmar-pedido", "facturar-un-pedido", "importar-y-exportar"],
  },
  {
    slug: "proveedores",
    title: "Dar de alta y mantener proveedores",
    module: "catalogs",
    kind: "howto",
    summary:
      "Origen y moneda, datos fiscales, compras y crédito, condiciones de pronto pago, cuentas bancarias y contactos.",
    keywords: [
      "proveedor nuevo",
      "alta de proveedor",
      "cuenta bancaria",
      "clabe",
      "credito del proveedor",
      "pronto pago",
      "extranjero",
    ],
    screens: [SUPPLIERS],
    requires: [SUPPLIERS],
    permission: "Proveedores: Crear y Editar.",
    steps: [
      {
        title: "Nuevo proveedor",
        body: "Proveedores › Nuevo.",
        href: `${SUPPLIERS}?view_type=form`,
      },
      {
        title: "Información general y fiscal",
        body: "Origen y moneda; un extranjero propone RFC XEXX010101000 e ID fiscal. Correos de facturación.",
      },
      {
        title: "Compras y crédito",
        body: "Comprador, tiempo de entrega, pedido mínimo y días de crédito (con motivo e historial).",
      },
      {
        title: "Condiciones de pago",
        body: "Tabulador de pronto pago: días desde la factura, descuento, monto mínimo, vigencia y forma de pago. No pueden pasar los días de crédito.",
      },
      {
        title: "Cuentas bancarias",
        body: "Con CLABE validada y una principal. Cambiarlas pide motivo y guarda un historial enmascarado.",
      },
    ],
    related: [
      "condiciones-de-pago-en-la-orden",
      "crear-orden-de-compra",
      "factura-de-proveedor",
    ],
  },
  {
    slug: "importar-y-exportar",
    title: "Importar y exportar con Excel",
    module: "catalogs",
    kind: "howto",
    summary:
      "Productos, clientes, proveedores, cotizaciones, órdenes de compra, choferes y vehículos se cargan con plantilla: primero se revisa y luego se guarda todo junto.",
    keywords: [
      "importar",
      "excel",
      "plantilla",
      "carga masiva",
      "exportar",
      "descargar",
      "xlsx",
    ],
    screens: [PRODUCTS, CLIENTS, SUPPLIERS],
    requires: [
      PRODUCTS,
      CLIENTS,
      SUPPLIERS,
      "/app/purchases/quotations",
      "/app/sales/quotations",
      "/app/fleet/drivers",
      "/app/fleet/vehicles",
    ],
    steps: [
      {
        title: "Descarga la plantilla",
        body: "En el engrane de la lista: plantilla o «Exportar» (trae lo que ya existe con los filtros de la lista: sirve para editar en Excel).",
      },
      {
        title: "Llénala",
        body: "Respeta los encabezados. Las columnas con lista desplegable aceptan sus valores. Un código existente actualiza; sin código, se da de alta.",
      },
      {
        title: "Importa y revisa",
        body: "«Importar» revisa el archivo sin guardar: cuántos se crean, cuántos cambian y los errores por fila y columna.",
      },
      {
        title: "Confirma",
        body: "Corrige y vuelve a elegir el archivo si hubo errores. Confirma: se guarda exactamente lo que se revisó.",
      },
    ],
    related: ["productos", "clientes", "proveedores"],
  },
];
