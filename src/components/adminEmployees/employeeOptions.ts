import { fetchEmployeeOptions } from "@/app/actions/employees-actions";
import type { Many2oneOption } from "@/components/ui/form/FieldMany2one";
import type { IEmployeeRef } from "@/lib/adminEmployees/interface";

/** Empleado como opción de un selector: nombre y su número a un lado. */
export const toEmployeeOption = (ref: IEmployeeRef): Many2oneOption => ({
  value: ref.id,
  label: ref.name,
  hint: `#${ref.employeeNumber}`,
});

/** Busca empleados activos en el back mientras se escribe (líder, subgerente, aprobadores). */
export async function searchEmployeeOptions(search: string): Promise<Many2oneOption[]> {
  const res = await fetchEmployeeOptions(search.trim() || undefined);
  if (!res.success) throw new Error(res.message);
  return (res.data ?? []).map(toEmployeeOption);
}
