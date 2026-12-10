import { Network } from "lucide-react";
import Link from "next/link";
import { DEPARTMENTS_PERMISSION, EMPLOYEES_PERMISSION, ORG_CHART_PATH } from "@/lib/adminEmployees/routes";
import { moduleAccess } from "@/lib/tenantAuth/access";
import { getCurrentTenantUser } from "@/lib/tenantSession";

/** Botón al organigrama: solo con permiso de leer Empleados o Departamentos (el back valida lo mismo). Va en <Suspense>. */
export default async function OrgChartButton() {
  const { user } = await getCurrentTenantUser();
  if (!moduleAccess(user, EMPLOYEES_PERMISSION).read && !moduleAccess(user, DEPARTMENTS_PERMISSION).read) return null;
  return (
    <Link href={ORG_CHART_PATH} className="btn btn-sm">
      <Network className="size-4" aria-hidden="true" />
      Organigrama
    </Link>
  );
}
