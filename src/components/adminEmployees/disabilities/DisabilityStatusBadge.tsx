import { DISABILITY_STATUS, type DisabilityStatus } from "@/lib/adminEmployees/disabilities";

export function DisabilityStatusBadge({ status }: { status: DisabilityStatus }) {
  const { label, badge } = DISABILITY_STATUS[status] ?? { label: status, badge: "badge-ghost" };
  return <span className={`badge badge-soft badge-sm whitespace-nowrap ${badge}`}>{label}</span>;
}
