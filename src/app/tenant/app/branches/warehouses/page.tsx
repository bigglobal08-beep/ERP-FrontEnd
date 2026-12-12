import { redirect } from "next/navigation";

// Almacenes se movió al módulo Inventario (/app/inventory/warehouses); se conservan los parámetros
export default async function OldWarehousesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) for (const item of [value].flat()) if (item !== undefined) params.append(key, item);
  redirect(`/app/inventory/warehouses${params.size ? `?${params}` : ""}`);
}
