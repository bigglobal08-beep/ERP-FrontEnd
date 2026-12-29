"use client";

import { Archive, ArchiveRestore, Check, Copy, KeyRound, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useWatch } from "react-hook-form";
import { useState } from "react";
import toast from "react-hot-toast";
import { createChecker, generateActivationCode, updateChecker } from "@/app/actions/attendance-actions";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import InfoTip from "@/components/ui/form/InfoTip";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, withLoading } from "@/components/ui/modal/modal";
import { PendingNavigationRoot, PendingSwap, usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import PageTitle from "@/components/ui/PageTitle";
import { TableSkeleton } from "@/components/ui/skeleton/ListSkeletons";
import StateMessage from "@/components/ui/StateMessage";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import { formatDateTimeIn, type IChecker } from "@/lib/adminEmployees/attendance";
import { timezoneLabel, timezoneShortLabel } from "@/lib/adminEmployees/interface";
import { branchHref } from "@/lib/branches/routes";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import {
  checkerSchema,
  toCheckerInput,
  toCheckerValues,
  type CheckerSchemaInput,
  type CheckerSchemaType,
} from "@/schemas/attendance.schema";
import { changedFields } from "@/schemas/employee.schema";
import RelativeTime from "../RelativeTime";

type Values = CheckerSchemaInput;
// timezone: null = usa la de la empresa; undefined = no se sabe (sin permiso de ver Sucursales)
type Branch = { id: string; name: string; timezone?: string | null };

/**
 * "Cancún (de la sucursal)" o "Ciudad de México (Centro) (de la empresa)" para la sucursal elegida. Se calcula en
 * el front mientras se elige; si no se sabe la zona de esa sucursal, la que ya tiene el checador guardado.
 */
function zoneText(branchId: string | null, branches: Branch[], companyTimezone: string | null, checker: IChecker | null): string {
  const company = companyTimezone ? `${timezoneLabel(companyTimezone)} (de la empresa)` : "La de la empresa";
  if (!branchId) return company;
  const branch = branches.find((item) => item.id === branchId);
  if (branch?.timezone) return `${timezoneShortLabel(branch.timezone)} (de la sucursal)`;
  if (branch?.timezone === null) return company;
  if (checker?.timezone && checker.branchId === branchId) {
    return checker.timezone === companyTimezone ? company : `${timezoneShortLabel(checker.timezone)} (de la sucursal)`;
  }
  return "La de la sucursal o, si no tiene, la de la empresa";
}

/** Lo que regresa el alta o "Generar código": el código va una sola vez en dataExtra. */
type ActivationCode = { name: string; code: string };

const codeOf = (res: ActionResponse<IChecker>) => {
  const code = res.dataExtra?.activationCode;
  return typeof code === "string" ? code : null;
};

export function CheckerStatusBadge({ checker, timeZone }: { checker: IChecker; timeZone: string }) {
  if (checker.status === "paired") return <span className="badge badge-soft badge-success badge-sm">Activado</span>;
  if (checker.status === "pending") {
    return (
      <span className="inline-flex flex-col gap-0.5">
        <span className="badge badge-soft badge-warning badge-sm whitespace-nowrap">Esperando activación</span>
        {checker.activationExpiresAt && (
          <span className="text-base-content/60 text-xs">vence {formatDateTimeIn(checker.activationExpiresAt, timeZone)}</span>
        )}
      </span>
    );
  }
  if (checker.status === "unpaired") return <span className="badge badge-soft badge-neutral badge-sm">Sin tablet</span>;
  return <span className="badge badge-ghost badge-sm">Archivado</span>;
}

/** Código de activación: no se cierra solo ni con Escape, porque no se vuelve a mostrar. */
function ActivationCodeDialog({ activation, onClose }: { activation: ActivationCode; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  // Mismo host del admin de la empresa: <empresa>.<dominio>
  const url = `${window.location.origin}/checador`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(activation.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <FormDialog title={`Código de activación: ${activation.name}`} onClose={onClose} persistent>
      <div className="space-y-4">
        <div className="bg-base-200 rounded-box flex flex-wrap items-center justify-between gap-3 p-4">
          <code className="flex-1 text-center text-4xl font-semibold tracking-[0.25em] select-all">{activation.code}</code>
          <button type="button" className="btn btn-sm" onClick={copy}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <p className="text-sm">
          En la tablet abre <strong className="break-all">{url}</strong> y captura este código. Sirve una sola vez y vence en 24 horas. No se vuelve a mostrar.
        </p>
        <div className="flex justify-end">
          <button type="button" className="btn btn-neutral btn-sm" onClick={onClose}>
            Listo
          </button>
        </div>
      </div>
    </FormDialog>
  );
}

function CheckerDialog({
  checker,
  branches,
  fieldAccess,
  companyTimezone,
  branchesHref,
  onClose,
  onCreated,
}: {
  checker: IChecker | null;
  branches: Branch[];
  fieldAccess: FieldAccess;
  companyTimezone: string | null;
  // Con permiso de editar Sucursales: enlace "Cambiar en Sucursales"
  branchesHref: string | null;
  onClose: () => void;
  onCreated: (activation: ActivationCode) => void;
}) {
  const router = useRouter();
  const initialValues = toCheckerValues(checker);
  // Nombre oculto por permiso (llega en null): relleno para poder guardar lo demás; no se manda
  if (checker && fieldAccess.name === "hidden") initialValues.name = "(oculto)";
  const methods = useZodForm(checkerSchema, { defaultValues: initialValues });
  const showError = useActionError(methods.setError);
  const branchId = useWatch({ control: methods.control, name: "branchId" }) ?? null;
  // La sucursal guardada aunque ya no esté activa
  const branchOptions: Many2oneOption[] = [
    ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
    ...(checker?.branch && !branches.some((branch) => branch.id === checker.branch?.id)
      ? [{ value: checker.branch.id, label: `${checker.branch.name} (archivada)` }]
      : []),
  ];

  const onSubmit = async (values: CheckerSchemaType) => {
    // Sin el módulo Sucursales el campo no se pinta y branchId se queda en null
    const input = toCheckerInput(values);
    if (!checker) {
      const confirmed = await modalConfirm("¿Seguro que quieres dar de alta este checador?");
      if (!confirmed) return false;
      const res = await withLoading(createChecker(input), "Guardando checador...");
      if (!res.success) {
        // Nombre repetido (409): en su campo si el back lo marca
        await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
        return false;
      }
      toast.success(res.message);
      const code = codeOf(res);
      onClose();
      if (code) onCreated({ name: res.data?.name ?? input.name, code });
      router.refresh();
      return;
    }

    // Solo lo que cambió y no está restringido (si lo guardado ya no pasa la validación, va todo lo permitido)
    const saved = checkerSchema.safeParse(initialValues);
    const body = changedFields(input, saved.success ? toCheckerInput(saved.data) : null, Object.keys(fieldAccess));
    if (!Object.keys(body).length) return onClose();
    const confirmed = await modalConfirm("¿Seguro que quieres guardar el checador?");
    if (!confirmed) return false;
    const res = await withLoading(updateChecker(checker.id, body), "Guardando checador...");
    if (!res.success) {
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    onClose();
    toast.success(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={checker ? "Editar checador" : "Nuevo checador"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false} fieldAccess={fieldAccess}>
        <FieldText<Values> name="name" label="Nombre *" maxLength={80} info="Cómo se identifica el checador, ej. Recepción o Almacén." />
        <FieldTextarea<Values> name="description" label="Descripción" maxLength={250} />
        {branchOptions.length > 0 && (
          <FieldMany2one<Values> name="branchId" label="Sucursal" options={branchOptions} allowClear placeholder="Sin sucursal" />
        )}
        {/* Solo lectura: el checador no tiene zona propia, usa la de su sucursal */}
        <p className="mb-2 flex flex-wrap items-center gap-1 text-sm">
          <span className="font-medium">Zona horaria:</span>
          {zoneText(branchId, branches, companyTimezone, checker)}
          <InfoTip text="La zona se configura en la sucursal" />
          {branchesHref && (
            <Link href={branchId ? branchHref(branchId) : branchesHref} className="link link-primary ml-1 text-xs">
              Cambiar en Sucursales
            </Link>
          )}
        </p>
        {fieldAccess.methods !== "hidden" && (
          <fieldset className="mt-2">
            <legend className="mb-1 text-sm font-medium">Métodos de validación</legend>
            <FieldBoolean<Values>
              name="nip"
              label="NIP"
              disabled
              info="El empleado checa con su número y su contraseña de checador, o con su NIP si no tiene. La validación por rostro llega más adelante."
            />
          </fieldset>
        )}
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Filtros: activos o archivados y sucursal (con el módulo). */
function CheckerFilters({ branches }: { branches: Branch[] }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const update = (changes: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    navigate(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <select
        aria-label="Filtrar por estado"
        className="select select-sm w-36"
        value={searchParams.get("active") ?? ""}
        onChange={(event) => update({ active: event.target.value })}
      >
        <option value="">Activos</option>
        <option value="false">Archivados</option>
      </select>
      {branches.length > 0 && (
        <select
          aria-label="Filtrar por sucursal"
          className="select select-sm w-44"
          value={searchParams.get("branchId") ?? ""}
          onChange={(event) => update({ branchId: event.target.value })}
        >
          <option value="">Sucursal: todas</option>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/**
 * Checadores (tablets). Al darlos de alta o con "Generar código" se muestra el código de activación UNA vez.
 * Sin eliminar: se archivan, y la tablet deja de funcionar.
 */
export default function CheckersScreen({
  checkers,
  branches,
  access,
  timeZone,
  companyTimezone,
  branchesHref,
}: {
  checkers: ActionResponse<IChecker[]>;
  branches: Branch[];
  access: IModuleAccess;
  timeZone: string;
  // Zona de la empresa; null si no se sabe
  companyTimezone: string | null;
  branchesHref: string | null;
}) {
  const router = useRouter();
  // undefined = cerrado, null = nuevo
  const [dialog, setDialog] = useState<IChecker | null | undefined>(undefined);
  const [activation, setActivation] = useState<ActivationCode | null>(null);
  const list = checkers.data ?? [];
  const fieldAccess = access.fields;
  const canArchive = access.update && !fieldAccess.active;
  const canGenerate = access.update && !fieldAccess.activation;
  const showBranch = fieldAccess.branchId !== "hidden";

  const generate = async (checker: IChecker) => {
    if (checker.status === "paired") {
      const ok = await modalConfirm("La tablet que tiene ahora deja de funcionar hasta que captures el código nuevo. ¿Continuar?", {
        title: "¿Generar otro código?",
        confirmText: "Generar código",
      });
      if (!ok) return;
    }
    const res = await withLoading(generateActivationCode(checker.id), "Generando código...");
    if (!res.success) return modalError(res.message);
    const code = codeOf(res);
    if (code) setActivation({ name: checker.name, code });
    router.refresh();
  };

  const toggleActive = async (checker: IChecker) => {
    const ok = await modalConfirm(
      checker.active
        ? "La tablet deja de funcionar. Para volver a usarlo, reactívalo y genera otro código."
        : `"${checker.name}" vuelve a estar activo. Genera un código para activar la tablet.`,
      { title: checker.active ? "¿Archivar el checador?" : "¿Reactivar el checador?", confirmText: checker.active ? "Archivar" : "Reactivar" },
    );
    if (!ok) return;
    const res = await withLoading(updateChecker(checker.id, { active: !checker.active }), "Guardando...");
    if (!res.success) return modalError(res.message);
    toast.success(res.message);
    router.refresh();
  };

  return (
    <PendingNavigationRoot>
      <PageTitle title="Checadores">
        {access.create && (
          <button type="button" className="btn btn-neutral btn-sm" onClick={() => setDialog(null)}>
            <Plus className="size-4" />
            Nuevo checador
          </button>
        )}
      </PageTitle>
      <CheckerFilters branches={branches} />

      <PendingSwap skeleton={<TableSkeleton columns={6} rows={5} />}>
        {!checkers.success ? (
          <StateMessage variant="error" message={checkers.message} />
        ) : !list.length ? (
          <StateMessage message="No hay checadores." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Nombre</th>
                  {showBranch && branches.length > 0 && <th>Sucursal</th>}
                  <th>Estado</th>
                  <th>Tablet</th>
                  <th>Última conexión</th>
                  {access.update && <th className="w-28" />}
                </tr>
              </thead>
              <tbody>
                {list.map((checker) => (
                  <tr key={checker.id} className="hover:bg-base-200">
                    <td className="font-medium">
                      {checker.name ?? "-"}
                      {checker.description && <p className="text-base-content/60 text-xs font-normal">{checker.description}</p>}
                    </td>
                    {showBranch && branches.length > 0 && (
                      <td>
                        {checker.branch?.name ?? "—"}
                        {/* La zona solo si es distinta de la de la empresa */}
                        {checker.timezone && companyTimezone && checker.timezone !== companyTimezone && (
                          <span className="text-base-content/60" title={`Zona horaria: ${timezoneLabel(checker.timezone)}`}>
                            {" "}
                            · {timezoneShortLabel(checker.timezone)}
                          </span>
                        )}
                      </td>
                    )}
                    <td>
                      <CheckerStatusBadge checker={checker} timeZone={timeZone} />
                    </td>
                    <td>{checker.device?.label || "—"}</td>
                    <td className="whitespace-nowrap">
                      {checker.lastSeenAt ? <RelativeTime value={checker.lastSeenAt} timeZone={timeZone} /> : "—"}
                    </td>
                    {access.update && (
                      <td>
                        <div className="flex justify-end gap-1">
                          {canGenerate && checker.active && (
                            <button type="button" title="Generar código" aria-label={`Generar código de ${checker.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => generate(checker)}>
                              <KeyRound className="size-4" />
                            </button>
                          )}
                          {canArchive && (
                            <button
                              type="button"
                              title={checker.active ? "Archivar" : "Reactivar"}
                              aria-label={`${checker.active ? "Archivar" : "Reactivar"} ${checker.name}`}
                              className="btn btn-ghost btn-xs btn-square"
                              onClick={() => toggleActive(checker)}
                            >
                              {checker.active ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />}
                            </button>
                          )}
                          <button type="button" title="Editar" aria-label={`Editar ${checker.name}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog(checker)}>
                            <Pencil className="size-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PendingSwap>

      {dialog !== undefined && (
        <CheckerDialog
          checker={dialog}
          branches={branches}
          fieldAccess={fieldAccess}
          companyTimezone={companyTimezone}
          branchesHref={branchesHref}
          onClose={() => setDialog(undefined)}
          onCreated={setActivation}
        />
      )}
      {activation && <ActivationCodeDialog activation={activation} onClose={() => setActivation(null)} />}
    </PendingNavigationRoot>
  );
}
