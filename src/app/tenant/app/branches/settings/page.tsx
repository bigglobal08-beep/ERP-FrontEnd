import { redirect } from "next/navigation";

// La configuración de inventario se movió al módulo Inventario (/app/inventory/settings); se conservan los parámetros
export default async function OldSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) for (const item of [value].flat()) if (item !== undefined) params.append(key, item);
  redirect(`/app/inventory/settings${params.size ? `?${params}` : ""}`);
}
