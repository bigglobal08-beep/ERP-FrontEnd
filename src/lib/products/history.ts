// Pestañas Compras y Ventas de la ficha del producto (GET /tenant/products/:id/purchase-history y sales-history).
// Los historiales salen de la facturación (facturas de proveedor registradas y facturas a clientes timbradas); el
// encabezado, de las órdenes y pedidos confirmados. Cantidades en la unidad base; importes sin IVA en la moneda del documento.

export interface IProductPurchaseHistory {
  // Por llegar: órdenes de compra confirmadas o recibidas parcial con lo que falta
  incoming: {
    quantity: number;
    orders: { orderId: string; folio: string; supplierName: string; date: string; expectedDate: string | null; overdue: boolean; pending: number }[];
  };
  // Lo facturado por los proveedores (facturas registradas), de lo más nuevo a lo más viejo
  history: {
    invoiceId: string;
    folio: string | null;
    supplierFolio: string | null;
    orderId: string;
    orderFolio: string;
    supplierName: string;
    date: string;
    currency: "MXN" | "USD";
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }[];
  truncated: boolean;
}

export interface IProductSalesHistory {
  // Por salir: pedidos confirmados o facturados parcial con lo que falta por salir del almacén
  outgoing: {
    quantity: number;
    orders: { orderId: string; folio: string; clientName: string; date: string; expectedDate: string | null; overdue: boolean; pending: number }[];
  };
  // Lo facturado a los clientes (facturas timbradas), de lo más nuevo a lo más viejo
  history: {
    invoiceId: string;
    folio: string | null;
    date: string;
    orderId: string;
    orderFolio: string;
    attendedByName: string | null;
    clientName: string;
    priceList: string | null;
    currency: "MXN" | "USD";
    quantity: number;
    unitPrice: number;
    discount: number;
    subtotal: number;
    // Devuelto con notas de crédito
    creditedQuantity: number;
  }[];
  truncated: boolean;
}
