"use client";

import { Pencil, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  FormProvider,
  useFormState,
  type FieldValues,
  type SubmitErrorHandler,
  type SubmitHandler,
  type UseFormReturn,
} from "react-hook-form";
import useBranchLock from "@/hooks/useBranchLock";
import useUnsavedChangesGuard from "@/hooks/useUnsavedChangesGuard";
import { ErrorModeContext, type ErrorMode } from "./errorMode";
import { FieldAccessContext, type FieldAccess } from "./fieldAccess";
import { FormEditingContext } from "./formEditing";
import useErrorToasts from "./useErrorToasts";

type FormLayoutProps<
  TFieldValues extends FieldValues,
  TTransformedValues,
> = Omit<ComponentProps<"form">, "onSubmit" | "children"> & {
  methods: UseFormReturn<TFieldValues, unknown, TTransformedValues>;
  // Con resolver recibe los valores ya validados/transformados por el esquema.
  // Si regresa false (no se guardó), el form sigue marcado con cambios sin guardar
  onSubmit: SubmitHandler<TTransformedValues>;
  onInvalid?: SubmitErrorHandler<TFieldValues>;
  // Avisa antes de salir de la página si hay cambios sin guardar (activo por defecto)
  guardUnsaved?: boolean;
  // toast (defecto): los errores de validación se muestran en toasts | inline: debajo de cada campo
  errorMode?: ErrorMode;
  // Modo ver/editar: el form abre en solo lectura y FormLayout pone los botones Editar / Cancelar / Guardar.
  // Los campos van dentro de <FormFields> para que se deshabiliten. Sin la prop, el form siempre se edita
  readMode?: boolean;
  // Con readMode: sin permiso no aparece el botón Editar
  canEdit?: boolean;
  submitLabel?: string;
  // Formularios de alta: después de guardar regresan a sus valores iniciales (vacíos). Next conserva el
  // estado de las páginas visitadas, así que sin esto al volver a "Nuevo" seguiría el registro anterior
  resetAfterSave?: boolean;
  // Ficha que ocupa la página (alta y edición de un registro): a partir de tablet el título, los botones y las
  // pestañas quedan fijos y solo <FormFields> hace scroll. Va como hijo directo del contenedor de la página
  fullHeight?: boolean;
  // Campos ocultos o de solo lectura para el usuario de la sesión (permisos del módulo; ver fieldAccess.ts)
  fieldAccess?: FieldAccess;
  // Documento que depende de la sucursal actual (cotización, orden de compra, movimiento...): mientras se captura
  // o edita, no se puede cambiar de sucursal en la barra superior
  lockBranch?: boolean;
  children: ReactNode;
};

const NO_RESTRICTIONS: FieldAccess = {};

export default function FormLayout<
  TFieldValues extends FieldValues,
  TTransformedValues = TFieldValues,
>({
  methods,
  onSubmit,
  onInvalid,
  guardUnsaved = true,
  errorMode = "toast",
  readMode,
  canEdit = true,
  submitLabel = "Guardar",
  resetAfterSave = false,
  fieldAccess = NO_RESTRICTIONS,
  fullHeight = false,
  lockBranch = false,
  children,
  className = "flex flex-col gap-2",
  ...props
}: FormLayoutProps<TFieldValues, TTransformedValues>) {
  // RHF muta `dirtyFields` en lugar de crear un objeto nuevo; el React Compiler memoiza
  // por referencia y no recalcularía `hasChanges`. Se excluye este componente del compilador
  "use no memo";

  const { dirtyFields, isSubmitting } = useFormState({
    control: methods.control,
  });
  // Se usa dirtyFields (comparación campo por campo) y no isDirty: isDirty compara el objeto
  // completo y marca "con cambios" si el form no define defaultValues para todos los campos
  const hasChanges = Object.keys(dirtyFields).length > 0;
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Navegación pendiente mientras el usuario decide en el diálogo
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const withModes = readMode !== undefined;
  const [editing, setEditing] = useState(!readMode);

  useUnsavedChangesGuard(guardUnsaved && hasChanges, (proceed) =>
    setPendingLeave(() => proceed),
  );

  useErrorToasts(methods.control, errorMode === "toast");
  useBranchLock(lockBranch && editing);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (pendingLeave && !dialog?.open) dialog?.showModal();
    if (!pendingLeave && dialog?.open) dialog.close();
  }, [pendingLeave]);

  // Tras guardar con éxito, los valores actuales pasan a ser el nuevo punto "sin cambios"
  const submit = (afterSave?: () => void) =>
    methods.handleSubmit(
      async (values) => {
        const result = await onSubmit(values);
        if (result === false) {
          // Cierra el diálogo de salida para que el usuario vea el error
          setPendingLeave(null);
          return;
        }
        if (resetAfterSave) methods.reset();
        else methods.reset(methods.getValues());
        // Solo la ficha de un registro vuelve a solo lectura; el alta sigue editable
        if (readMode) setEditing(false);
        afterSave?.();
      },
      (errors) => {
        // Si al guardar desde el diálogo hay errores, se cierra para que el usuario los vea
        setPendingLeave(null);
        onInvalid?.(errors);
      },
    );

  const leave = () => {
    const proceed = pendingLeave;
    setPendingLeave(null);
    proceed?.();
  };

  // Botones del modo ver/editar: Editar, o Cancelar y Guardar mientras se edita
  const actions = (place: "top" | "bottom") =>
    (editing || canEdit) && (
      <div className={place === "top" ? "mb-2 flex flex-wrap justify-end gap-2" : "mt-4 flex flex-wrap justify-center gap-2"}>
        {editing ? (
          <>
            {readMode && (
              <button
                key="cancel"
                type="button"
                className="btn btn-outline btn-sm min-w-28"
                disabled={isSubmitting}
                onClick={() => {
                  methods.reset();
                  setEditing(false);
                }}
              >
                Cancelar
              </button>
            )}
            <button
              key="save"
              type="submit"
              className={`btn btn-neutral btn-sm ${place === "top" ? "min-w-28" : "w-full max-w-xs"}`}
              disabled={isSubmitting}
            >
              {isSubmitting && <span className="loading loading-spinner loading-xs" />}
              {submitLabel}
            </button>
          </>
        ) : (
          <button key="edit" type="button" className="btn btn-neutral btn-sm min-w-28" onClick={() => setEditing(true)}>
            <Pencil className="size-4" /> Editar
          </button>
        )}
      </div>
    );

  return (
    <FormProvider {...methods}>
      <ErrorModeContext value={errorMode}>
        <FormEditingContext value={{ editing, fullHeight }}>
        <FieldAccessContext value={fieldAccess}>
          <form
            noValidate
            className={`app-form ${fullHeight ? `${className} md:min-h-0 md:flex-1` : className}`}
            onSubmit={submit()}
            // Solo lectura: los campos bloqueados se ven como texto normal (globals.css), no grises
            data-readonly={withModes && !editing ? "true" : undefined}
            {...props}
          >
            {/* Ficha de un registro (readMode): los botones van al inicio del formulario */}
            {readMode && actions("top")}
            {children}
            {/* Alta: Guardar al final */}
            {withModes && !readMode && actions("bottom")}
          </form>
        </FieldAccessContext>
        </FormEditingContext>
      </ErrorModeContext>

      {/* Fuera del <form> para no anidar elementos de formulario */}
      <dialog
        ref={dialogRef}
        className="modal"
        // Escape cierra el diálogo: equivale a "Seguir editando"
        onClose={() => setPendingLeave(null)}
      >
        <div className="modal-box max-w-md">
          {/* Primer elemento enfocable: un Enter accidental no descarta los cambios */}
          <button
            type="button"
            aria-label="Cerrar"
            className="btn btn-ghost btn-xs btn-square absolute top-3 right-3"
            onClick={() => setPendingLeave(null)}
          >
            <X className="size-4" />
          </button>
          <h3 className="pr-6 text-lg font-semibold">
            ¿Desea salir sin guardar los cambios?
          </h3>
          <p className="text-base-content/70 mt-1 text-sm">
            Advertencia: al salir se perderán los cambios.
          </p>
          <div className="modal-action flex-wrap">
            <button
              type="button"
              className="btn btn-error btn-outline btn-sm"
              onClick={() => {
                methods.reset();
                leave();
              }}
            >
              Salir sin guardar
            </button>
            <button
              type="button"
              className="btn btn-primary btn-outline btn-sm"
              disabled={isSubmitting}
              onClick={() => submit(leave)()}
            >
              {isSubmitting && <span className="loading loading-spinner loading-xs" />}
              Guardar y salir
            </button>
            <button
              type="button"
              className="btn btn-neutral btn-sm"
              onClick={() => setPendingLeave(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
        <div className="modal-backdrop" onClick={() => setPendingLeave(null)} />
      </dialog>
    </FormProvider>
  );
}
