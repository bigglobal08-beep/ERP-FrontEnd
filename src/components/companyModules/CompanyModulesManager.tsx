"use client";

import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  addCompanyModuleChild,
  createCompanyModule,
  deleteCompanyModule,
  deleteCompanyModuleChild,
  reorderCompanyModuleChildren,
  updateCompanyModule,
  updateCompanyModuleChild,
} from "@/app/actions/companyModules-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldText from "@/components/ui/form/FieldText";
import FormLayout from "@/components/ui/form/FormLayout";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import PageTitle from "@/components/ui/PageTitle";
import StateMessage from "@/components/ui/StateMessage";
import StatusBadge from "@/components/ui/StatusBadge";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import type {
  ICompanyModule,
  ICompanyModuleChild,
} from "@/lib/companyModules/interface";
import {
  companyModuleChildSchema,
  companyModuleSchema,
  type CompanyModuleChildSchemaType,
  type CompanyModuleSchemaType,
} from "@/schemas/companyModule.schema";

// Editar copia el cambio a las empresas: el backend dice a cuántas
const successMessage = (message: string, extra?: Record<string, unknown>) =>
  typeof extra?.companiesUpdated === "number"
    ? `${message}. Empresas actualizadas: ${extra.companiesUpdated}.`
    : message;

function ModuleDialog({
  module,
  onClose,
}: {
  module: ICompanyModule | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const methods = useZodForm(companyModuleSchema, {
    defaultValues: {
      key: module?.key ?? "",
      span: module?.span ?? "",
      className: module?.className ?? "",
      href: module?.href ?? "",
      defaultActiveKey: module?.defaultActiveKey ?? "",
      eventKey: module?.eventKey ?? "",
      order: module?.order ?? 0,
      active: module?.active ?? true,
    },
  });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: CompanyModuleSchemaType) => {
    const confirmed = module
      ? await modalConfirm("Advertencia: los cambios se copiarán a las empresas que tienen este módulo.", {
          title: "¿Seguro que quieres guardar el módulo?",
        })
      : await modalConfirm("¿Seguro que quieres crear este módulo?");
    if (!confirmed) return false;

    const res = await withLoading(
      module ? updateCompanyModule(module.id, values) : createCompanyModule(values),
      "Guardando módulo...",
    );
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(successMessage(res.message, res.dataExtra));
    router.refresh();
  };

  return (
    <FormDialog title={module ? "Editar módulo" : "Nuevo módulo"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldText<CompanyModuleSchemaType>
          name="key"
          label="Clave *"
          readOnly={!!module}
          hint="Ej. recursos-humanos. No se puede cambiar después."
        />
        <FieldText<CompanyModuleSchemaType> name="span" label="Texto *" />
        <FieldText<CompanyModuleSchemaType> name="href" label="Ruta" />
        <FieldText<CompanyModuleSchemaType> name="className" label="Clase del ícono" />
        <FieldNumber<CompanyModuleSchemaType> name="order" label="Orden" widget="integer" />
        <FieldText<CompanyModuleSchemaType> name="defaultActiveKey" label="defaultActiveKey" />
        <FieldText<CompanyModuleSchemaType> name="eventKey" label="eventKey" />
        <FieldBoolean<CompanyModuleSchemaType> name="active" label="Módulo activo" variant="toggle" />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

function ChildDialog({
  moduleId,
  child,
  onClose,
}: {
  moduleId: string;
  child: ICompanyModuleChild | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const methods = useZodForm(companyModuleChildSchema, {
    defaultValues: {
      span: child?.span ?? "",
      className: child?.className ?? "",
      href: child?.href ?? "",
      defaultActiveKey: child?.defaultActiveKey ?? "",
      eventKey: child?.eventKey ?? "",
      active: child?.active ?? true,
    },
  });
  const showError = useActionError(methods.setError);

  const onSubmit = async (values: CompanyModuleChildSchemaType) => {
    const confirmed = child
      ? await modalConfirm("Advertencia: los cambios se copiarán a las empresas que tienen este submenú.", {
          title: "¿Seguro que quieres guardar el submenú?",
        })
      : await modalConfirm("Advertencia: no se asignará solo a las empresas que ya tienen el módulo.", {
          title: "¿Seguro que quieres crear este submenú?",
        });
    if (!confirmed) return false;

    const res = await withLoading(
      child
        ? updateCompanyModuleChild(moduleId, child.id, values)
        : addCompanyModuleChild(moduleId, values),
      "Guardando submenú...",
    );
    if (!res.success) {
      await showError(res);
      return false;
    }
    onClose();
    await modalSuccess(successMessage(res.message, res.dataExtra));
    router.refresh();
  };

  return (
    <FormDialog title={child ? "Editar submenú" : "Nuevo submenú"} onClose={onClose}>
      <FormLayout methods={methods} onSubmit={onSubmit} errorMode="inline" guardUnsaved={false}>
        <FieldText<CompanyModuleChildSchemaType> name="span" label="Texto *" />
        <FieldText<CompanyModuleChildSchemaType> name="href" label="Ruta" />
        <FieldText<CompanyModuleChildSchemaType> name="className" label="Clase del ícono" />
        <FieldText<CompanyModuleChildSchemaType> name="defaultActiveKey" label="defaultActiveKey" />
        <FieldText<CompanyModuleChildSchemaType> name="eventKey" label="eventKey" />
        <FieldBoolean<CompanyModuleChildSchemaType>
          name="active"
          label="Submenú activo"
          variant="toggle"
          hint={child ? undefined : "No se asigna solo a las empresas que ya tienen el módulo."}
        />
        <button type="submit" className="btn btn-neutral btn-sm mt-2">Guardar</button>
      </FormLayout>
    </FormDialog>
  );
}

/** Eliminar un submenú. Si alguna empresa lo tiene asignado (409) no se elimina: se cierra y se avisa con el mensaje del back. */
function ChildDeleteDialog({
  module,
  child,
  onDeleted,
  onClose,
}: {
  module: ICompanyModule;
  child: ICompanyModuleChild;
  onDeleted: (module: ICompanyModule) => void;
  onClose: () => void;
}) {
  const router = useRouter();

  const confirm = async () => {
    const res = await withLoading(deleteCompanyModuleChild(module.id, child.id), "Eliminando submenú...");
    onClose();
    if (res.success && res.data) {
      toast.success(res.message);
      onDeleted(res.data);
      return;
    }
    if (res.status === 409) {
      toast.error(res.message);
      return;
    }
    if (res.status === 404) {
      toast.error(res.message);
      router.refresh();
      return;
    }
    await modalError(res.message);
  };

  return (
    <FormDialog title="Eliminar submenú" onClose={onClose}>
      <p className="text-sm">¿Eliminar el submenú &quot;{child.span}&quot;?</p>
      <p className="text-base-content/60 mt-2 text-xs">Si solo quieres ocultarlo, edítalo y desactívalo.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-error btn-sm" onClick={() => void confirm()}>
          Eliminar
        </button>
      </div>
    </FormDialog>
  );
}

type DialogState =
  | { type: "module"; module: ICompanyModule | null }
  | { type: "child"; moduleId: string; child: ICompanyModuleChild | null }
  | { type: "deleteChild"; module: ICompanyModule; child: ICompanyModuleChild }
  | null;

// Cuánto se ve el aviso "Orden aplicado a N empresa(s)"
const NOTICE_MS = 4000;

export default function CompanyModulesManager({
  modules,
  canCreate,
  canUpdate,
  canDelete,
}: {
  modules: ICompanyModule[];
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const showError = useActionError();
  const [dialog, setDialog] = useState<DialogState>(null);
  // Módulo que respondió el back (o el orden que se acaba de mover): gana sobre la lista si es igual o más reciente
  const [local, setLocal] = useState<Record<string, ICompanyModule>>({});
  // Módulos guardando su orden: sus flechas se deshabilitan para no encimar dos peticiones
  const [saving, setSaving] = useState<string[]>([]);
  const [notices, setNotices] = useState<Record<string, string>>({});
  const shown = modules.map((module) => {
    const override = local[module.id];
    return override && override.updatedAt >= module.updatedAt ? override : module;
  });

  const replace = (module: ICompanyModule) => setLocal((current) => ({ ...current, [module.id]: module }));

  const notice = (moduleId: string, text: string) => {
    setNotices((current) => ({ ...current, [moduleId]: text }));
    window.setTimeout(() => {
      setNotices((current) => {
        const next = { ...current };
        if (next[moduleId] === text) delete next[moduleId];
        return next;
      });
    }, NOTICE_MS);
  };

  // Mueve el submenú de inmediato y manda la lista completa de ids; si falla, regresa al orden anterior
  const move = async (module: ICompanyModule, index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= module.children.length) return;
    const children = [...module.children];
    [children[index], children[target]] = [children[target], children[index]];
    const previous = local[module.id];
    replace({ ...module, children });
    setSaving((current) => [...current, module.id]);
    const res = await reorderCompanyModuleChildren(module.id, children.map((child) => child.id));
    setSaving((current) => current.filter((id) => id !== module.id));

    if (res.success && res.data) {
      replace(res.data);
      const updated = res.dataExtra?.companiesUpdated;
      if (typeof updated === "number" && updated > 0) notice(module.id, `Orden aplicado a ${updated} empresa(s)`);
      return;
    }
    setLocal((current) => {
      const next = { ...current };
      if (previous) next[module.id] = previous;
      else delete next[module.id];
      return next;
    });
    toast.error(res.message);
    // 400: alguien agregó o quitó un submenú; 404: el módulo ya no existe
    if (res.status === 400 || res.status === 404) router.refresh();
  };

  const remove = async (module: ICompanyModule) => {
    const confirmed = await modalConfirm(`¿Seguro que quieres eliminar el módulo "${module.span}"?`, {
      danger: true,
      confirmText: "Eliminar",
    });
    if (!confirmed) return;
    const res = await withLoading(deleteCompanyModule(module.id), "Eliminando módulo...");
    if (!res.success) return showError(res);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <>
      <PageTitle title="Módulos de empresas">
        <ConditionalRender cond={canCreate}>
          <button
            type="button"
            className="btn btn-neutral btn-sm"
            onClick={() => setDialog({ type: "module", module: null })}
          >
            <Plus className="size-4" /> Nuevo
          </button>
        </ConditionalRender>
      </PageTitle>

      {!shown.length && <StateMessage message="Todavía no hay módulos en el catálogo." />}

      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((module) => (
          <section key={module.id} className="card card-border bg-base-100">
            <div className="card-body min-w-0 gap-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold break-words">{module.span}</h2>
                    <StatusBadge active={module.active} />
                  </div>
                  <p className="text-base-content/60 text-xs break-all">
                    {module.key} · orden {module.order}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <ConditionalRender cond={canUpdate}>
                    <button type="button" aria-label={`Agregar submenú a ${module.span}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog({ type: "child", moduleId: module.id, child: null })}>
                      <Plus className="size-4" />
                    </button>
                    <button type="button" aria-label={`Editar ${module.span}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog({ type: "module", module })}>
                      <Pencil className="size-3.5" />
                    </button>
                  </ConditionalRender>
                  <ConditionalRender cond={canDelete}>
                    <button type="button" aria-label={`Eliminar ${module.span}`} className="btn btn-ghost btn-xs btn-square text-error" onClick={() => remove(module)}>
                      <Trash2 className="size-3.5" />
                    </button>
                  </ConditionalRender>
                </div>
              </div>
              <ConditionalRender cond={module.children.length > 0}>
                {/* Alto de unos 10 submenús (~49px cada uno); los demás se ven con scroll dentro de la tarjeta */}
                <ul className="divide-base-200 max-h-[30.5rem] divide-y overflow-y-auto overscroll-contain pr-1">
                  {module.children.map((child, index) => (
                    <li key={child.id} className="flex items-center justify-between gap-2 py-1.5">
                      <div className="min-w-0 text-sm">
                        <p className="break-words">{child.span}</p>
                        <p className="text-base-content/60 text-xs break-all">{child.href || "Sin ruta"}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <ConditionalRender cond={canUpdate}>
                          <button
                            type="button"
                            aria-label={`Subir ${child.span}`}
                            className="btn btn-ghost btn-xs btn-square"
                            disabled={index === 0 || saving.includes(module.id)}
                            onClick={() => void move(module, index, -1)}
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Bajar ${child.span}`}
                            className="btn btn-ghost btn-xs btn-square"
                            disabled={index === module.children.length - 1 || saving.includes(module.id)}
                            onClick={() => void move(module, index, 1)}
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                        </ConditionalRender>
                        <StatusBadge active={child.active} />
                        <ConditionalRender cond={canUpdate}>
                          <button type="button" aria-label={`Editar ${child.span}`} className="btn btn-ghost btn-xs btn-square" onClick={() => setDialog({ type: "child", moduleId: module.id, child })}>
                            <Pencil className="size-3.5" />
                          </button>
                          {/* El back pide company-modules.update para eliminar un submenú (es un cambio al módulo) */}
                          <button type="button" aria-label={`Eliminar ${child.span}`} className="btn btn-ghost btn-xs btn-square text-error" onClick={() => setDialog({ type: "deleteChild", module, child })}>
                            <Trash2 className="size-3.5" />
                          </button>
                        </ConditionalRender>
                      </div>
                    </li>
                  ))}
                </ul>
              </ConditionalRender>
              <ConditionalRender cond={!!notices[module.id]}>
                <p role="status" className="text-success text-xs">
                  {notices[module.id]}
                </p>
              </ConditionalRender>
            </div>
          </section>
        ))}
      </div>

      {dialog?.type === "module" && (
        <ModuleDialog module={dialog.module} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "child" && (
        <ChildDialog moduleId={dialog.moduleId} child={dialog.child} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "deleteChild" && (
        <ChildDeleteDialog module={dialog.module} child={dialog.child} onDeleted={replace} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
