"use client";

import { BadgePercent } from "lucide-react";
import type { ArrayPath, FieldValues } from "react-hook-form";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldRecordList from "@/components/ui/form/FieldRecordList";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FormGroup from "@/components/ui/form/FormGroup";
import { PAYMENT_FORMS } from "@/lib/sat/catalogs";
import type { IPaymentPlan } from "@/lib/suppliers/interface";

const shortDate = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
const money = (amount: number, currency: string) => new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(amount);
const paymentFormLabel = (value: unknown) => PAYMENT_FORMS.find((form) => form.value === value)?.label ?? String(value);

/** "desde 1 dic 2026 hasta 31 dic 2026", "hasta 31 dic 2026" o "" (sin límite). */
export function validityText(from: unknown, to: unknown): string {
  const parts = [from ? `desde ${shortDate(String(from))}` : "", to ? `hasta ${shortDate(String(to))}` : ""].filter(Boolean);
  return parts.length ? `Vigente ${parts.join(" ")}` : "";
}

/**
 * Tabulador de pronto pago (lista de condiciones con su diálogo): lo usan la ficha del proveedor y la orden de compra,
 * que lleva su propia copia editable. `name` es el arreglo del formulario (paymentTerms).
 */
export function PaymentTermsField<TFieldValues extends FieldValues>({
  name,
  currency,
  hint = "Los días no pueden pasar los días de crédito que da el proveedor. Sin vigencia, aplica siempre.",
}: {
  name: ArrayPath<TFieldValues>;
  currency: string;
  hint?: string;
}) {
  return (
    <FieldRecordList<TFieldValues>
      name={name}
      label="Condiciones de pago"
      hint={hint}
      itemLabel="Condición de pago"
      addLabel="Agregar condición"
      emptyText="Sin condiciones de pago."
      max={20}
      newRow={() => ({ id: "", name: "", days: 0, discount: 0, minimumAmount: null, validFrom: null, validTo: null, paymentForm: null, notes: "" }) as never}
      renderCard={(row) => {
        const min = row.minimumAmount as number | null;
        const details = [
          min ? `Desde ${money(min, currency)}` : "",
          validityText(row.validFrom, row.validTo),
          row.paymentForm ? `Solo ${paymentFormLabel(row.paymentForm)}` : "",
        ].filter(Boolean);
        return (
          <>
            <p className="flex items-center gap-2 font-medium">
              <BadgePercent className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{String(row.name || "Sin nombre")}</span>
              <span className="badge badge-neutral badge-sm">{Number(row.discount ?? 0)} %</span>
            </p>
            <p className="text-base-content/70 mt-1">{Number(row.days) ? `Hasta ${Number(row.days)} días de la fecha de factura` : "De contado (el mismo día)"}</p>
            {!!details.length && <p className="text-base-content/60 mt-1 text-xs">{details.join(" · ")}</p>}
            {!!row.notes && <p className="text-base-content/60 mt-1 text-xs italic">{String(row.notes)}</p>}
          </>
        );
      }}
      renderForm={(path) => (
        <FormGroup md={2}>
          <FieldText name={`${path}.name`} label="Nombre *" maxLength={80} placeholder="Ej. Pago puntual" />
          <FieldNumber name={`${path}.days`} label="Días de plazo *" widget="integer" hint="Desde la fecha de la factura; 0 = de contado" />
          <FieldNumber name={`${path}.discount`} label="Descuento % *" widget="float" decimals={2} hint="Sobre el subtotal" />
          <FieldNumber
            name={`${path}.minimumAmount`}
            label="Monto mínimo de factura"
            widget="monetary"
            currency={currency}
            hint="Subtotal desde el que aplica; vacío = cualquiera"
          />
          <FieldDate name={`${path}.validFrom`} label="Vigente desde" />
          <FieldDate name={`${path}.validTo`} label="Vigente hasta" />
          <FieldMany2one
            name={`${path}.paymentForm`}
            label="Forma de pago requerida"
            options={PAYMENT_FORMS}
            allowClear
            placeholder="Cualquiera"
            hint="Ej. solo por transferencia"
          />
          <FieldTextarea name={`${path}.notes`} label="Notas" maxLength={300} rows={2} />
        </FormGroup>
      )}
    />
  );
}

/**
 * Presupuesto del pronto pago: por condición, hasta qué día pagar, el ahorro y lo que se pagaría. Las que no aplican
 * (monto mínimo, vigencia) se muestran tachadas con el motivo.
 */
export function PaymentPlanTable({ plan, currency, baseLabel }: { plan: IPaymentPlan; currency: string; baseLabel: string }) {
  if (!plan.rows.length) return <p className="text-base-content/60 text-sm">Sin condiciones de pago: no hay descuentos por pronto pago.</p>;
  const best = plan.rows.filter((row) => row.applies).sort((a, b) => b.discountAmount + b.taxDiscount - (a.discountAmount + a.taxDiscount))[0];
  return (
    <div className="flex flex-col gap-3">
      <p className="text-base-content/70 text-sm">
        {baseLabel}: <span className="font-medium">{shortDate(plan.baseDate)}</span>. Total del documento {money(plan.total, currency)} (subtotal{" "}
        {money(plan.subtotal, currency)} + impuestos {money(plan.taxTotal, currency)}).
      </p>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Condición</th>
              <th className="text-right">Desc.</th>
              <th>Pagar a más tardar</th>
              <th className="text-right">Ahorro</th>
              <th className="text-right">A pagar</th>
              <th>Notas</th>
            </tr>
          </thead>
          <tbody>
            {plan.rows.map((row) => (
              <tr key={row.termId} className={row.applies ? "" : "text-base-content/50"}>
                <td className="font-medium">
                  {row.name}
                  {best?.termId === row.termId && <span className="badge badge-success badge-soft badge-sm ml-2">Mejor ahorro</span>}
                </td>
                <td className="text-right tabular-nums">{row.discount} %</td>
                <td className="whitespace-nowrap">
                  {shortDate(row.payBy)}
                  <span className="text-base-content/50 ml-1 text-xs">({row.days ? `${row.days} días` : "contado"})</span>
                </td>
                <td className={`text-right tabular-nums ${row.applies ? "text-success" : "line-through"}`}>
                  {money(row.discountAmount + row.taxDiscount, currency)}
                </td>
                <td className={`text-right tabular-nums ${row.applies ? "font-semibold" : "line-through"}`}>{money(row.totalToPay, currency)}</td>
                <td className="text-xs">
                  {row.reason ?? [row.paymentForm ? `Solo ${paymentFormLabel(row.paymentForm)}` : ""].filter(Boolean).join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-base-content/60 text-xs">
        El descuento va sobre el subtotal y los impuestos bajan en proporción; el proveedor lo documenta con su nota de crédito.
      </p>
    </div>
  );
}
