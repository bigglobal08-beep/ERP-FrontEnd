import SaleReturnsPage from "@/components/sales/SaleReturnsPage";
import type { RawSearchParams } from "@/lib/listParams";

// Devoluciones de clientes: entran a Cuarentena desde un envío entregado; aquí se liberan o se mandan a Merma.
export default function PageSaleReturns({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <SaleReturnsPage searchParams={searchParams} />;
}
