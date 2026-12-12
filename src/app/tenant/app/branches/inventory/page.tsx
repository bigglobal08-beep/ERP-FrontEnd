import { redirect } from "next/navigation";

// Inventario se movió a su propio módulo (/app/inventory/stock); se conservan los parámetros
export default async function OldInventoryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) for (const item of [value].flat()) if (item !== undefined) params.append(key, item);
  redirect(`/app/inventory/stock${params.size ? `?${params}` : ""}`);
}
