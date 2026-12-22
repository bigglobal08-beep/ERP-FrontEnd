import { Suspense } from "react";
import { fetchMyDirectory } from "@/app/actions/devices-actions";
import DirectoryScreen from "@/components/adminEmployees/directory/DirectoryScreen";
import LoadingPage from "@/components/ui/LoadingPage";
import { parseListParams, type RawSearchParams } from "@/lib/listParams";
import { getCurrentPerson } from "@/lib/tenantSession";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

async function MyDirectoryView({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  // Cualquier empleado (NIP o usuario ligado); sin empleado ligado regresa al inicio
  const [params] = await Promise.all([searchParams, getCurrentPerson()]);
  const { page, limit, search } = parseListParams(params);
  const list = await fetchMyDirectory({
    page,
    limit,
    search: search || undefined,
    withContact: first(params.withContact) === "true" || undefined,
  });

  return (
    <DirectoryScreen
      entries={list.data ?? []}
      total={list.total ?? 0}
      page={list.page ?? page}
      limit={list.limit ?? limit}
      error={list.success ? null : list.message}
      // El portal no tiene de dónde sacar los departamentos y sucursales: solo buscador y "con datos de contacto"
      departments={[]}
      branches={[]}
    />
  );
}

// Se sirve en <slug>.<dominio>/app/me/directory por el rewrite de proxy.ts
export default function PageMyDirectory({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<LoadingPage message="Cargando directorio..." />}>
      <MyDirectoryView searchParams={searchParams} />
    </Suspense>
  );
}
