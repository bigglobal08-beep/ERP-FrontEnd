"use client";

import { useRouter } from "next/navigation";
import { useState, type ComponentProps } from "react";
import { useWatch } from "react-hook-form";
import { createEmployee, updateEmployee } from "@/app/actions/employees-actions";
import ConditionalRender from "@/components/ui/ConditionalRender";
import type { FieldAccess } from "@/components/ui/form/fieldAccess";
import FieldAutocomplete from "@/components/ui/form/FieldAutocomplete";
import FieldBoolean from "@/components/ui/form/FieldBoolean";
import FieldDate from "@/components/ui/form/FieldDate";
import FieldMany2one, { type Many2oneOption } from "@/components/ui/form/FieldMany2one";
import FieldNumber from "@/components/ui/form/FieldNumber";
import FieldOne2many from "@/components/ui/form/FieldOne2many";
import FieldRestricted from "@/components/ui/form/FieldRestricted";
import FieldState from "@/components/ui/form/FieldState";
import FieldText from "@/components/ui/form/FieldText";
import FieldTextarea from "@/components/ui/form/FieldTextarea";
import FieldWrapper from "@/components/ui/form/FieldWrapper";
import FormFields from "@/components/ui/form/FormFields";
import { useFormEditing } from "@/components/ui/form/formEditing";
import FormGroup, { FormCol } from "@/components/ui/form/FormGroup";
import FormLayout from "@/components/ui/form/FormLayout";
import FormTabs, { type FormTab } from "@/components/ui/form/FormTabs";
import usePostalCode from "@/components/ui/form/usePostalCode";
import { modalConfirm, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import SecretDialog from "@/components/ui/modal/SecretDialog";
import useActionError from "@/hooks/useActionError";
import useZodForm from "@/hooks/useZodForm";
import {
  ANNIVERSARY_LETTER_OPTIONS,
  BLOOD_TYPE_OPTIONS,
  departmentLevels,
  departmentRoleLabel,
  GENDER_OPTIONS,
  type IEmployee,
  type IEmployeeFormOptions,
  type IHierarchyLevel,
  type IUserOption,
  roleInText,
} from "@/lib/adminEmployees/interface";
import { EDUCATION_OPTIONS, KINSHIP_OPTIONS, NATIONALITY_OPTIONS } from "@/lib/adminEmployees/profileOptions";
import { employeeHref } from "@/lib/adminEmployees/routes";
import EmployeeSchedule from "@/components/adminEmployees/schedules/EmployeeSchedule";
import SchedulePicker, { type ScheduleShiftOption } from "@/components/adminEmployees/schedules/SchedulePicker";
import { WageHistoryButton } from "../wages/WageHistoryPanel";
import EmployeeDocuments from "./EmployeeDocuments";
import {
  changedFields,
  employeeSchema,
  NO_DEPARTMENT_ROLE,
  NO_USER,
  toEmployeeInput,
  toEmployeeValues,
  type EmployeeSchemaInput,
  type EmployeeSchemaType,
} from "@/schemas/employee.schema";
import { mapShiftDayField } from "@/schemas/employee-settings.schema";

type Values = EmployeeSchemaInput;

// Los errores de los teléfonos llegan por subcampo (phone.e164Number): se marcan en el campo de texto. Los de la comida
// del horario (customDays.0.lunch.start), en sus dos horas
const mapField = (field: string) => mapShiftDayField(field.replace(/^((?:emergencyContacts\.\d+\.)?phone|homePhone|companyPhone)\..+$/, "$1"));

// En la edición el horario no va en el PATCH: se cambia en su pestaña (PUT /employees/{id}/schedule)
const SCHEDULE_FIELDS = ["shiftId", "customDays"];

const newContact = () => ({ name: "", kinship: "", phone: "", phoneOriginal: null });

/** "Líder, gerente y subgerente autorizan...": con los cargos en uso de la empresa. */
function departmentRoleInfo(levels: IHierarchyLevel[]): string {
  const names = levels.map((level, index) => (index ? roleInText(level) : level.name));
  if (names.length < 2) return `${names.join("")} autoriza las incidencias del departamento y aparece arriba en el organigrama`;
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]} autorizan las incidencias del departamento y aparecen arriba en el organigrama`;
}

/**
 * Cargo en su departamento (se guarda en el departamento). Sin departamento no se elige. En modo lectura se ve como
 * texto: el nombre que le puso la empresa (Director para el líder de Dirección) o "—".
 */
function DepartmentRoleField({
  departmentId,
  departmentName,
  levels: companyLevels,
}: {
  departmentId: string | null;
  departmentName: string | null;
  levels: IHierarchyLevel[];
}) {
  const levels = departmentLevels(companyLevels, departmentName);
  const { editing } = useFormEditing();
  const options: Many2oneOption[] = [
    { value: NO_DEPARTMENT_ROLE, label: editing ? "Ninguno" : "—" },
    ...levels.map((level) => ({ value: level.role, label: level.name })),
  ];
  return (
    <fieldset disabled={!departmentId} className="min-w-0">
      <FieldMany2one<Values>
        name="departmentRole"
        label="Cargo en su departamento"
        options={options}
        info={departmentRoleInfo(levels)}
        hint={!departmentId && editing ? "Elige primero un departamento" : undefined}
      />
    </fieldset>
  );
}

/** Líder de su departamento, solo lectura: sale del departamento guardado, así que al cambiarlo se ve hasta guardar. */
function LeaderField({ label, leader, stale }: { label: string; leader: IEmployee["leader"]; stale: boolean }) {
  return (
    <FieldWrapper label={label} hint={stale ? "Se actualiza al guardar" : undefined}>
      <input
        type="text"
        className="input w-full"
        aria-label={label}
        disabled
        value={leader && !stale ? `#${leader.employeeNumber} ${leader.name}` : "—"}
      />
    </FieldWrapper>
  );
}

/** Domicilio particular: opcional y por partes (FieldsAddress pide casi todo). El código postal llena lo demás. */
function EmployeeAddressFields() {
  const { neighborhoods, hint, onZipCodeChange } = usePostalCode("address");
  return (
    <>
      <FieldText<Values> name="address.street" label="Calle" maxLength={160} />
      <FieldText<Values> name="address.exteriorNumber" label="No. exterior" maxLength={20} />
      <FieldText<Values> name="address.interiorNumber" label="No. interior" maxLength={20} />
      <FieldText<Values> name="address.country" label="País" maxLength={80} />
      <FieldText<Values>
        name="address.zipCode"
        label="Código postal"
        maxLength={5}
        inputMode="numeric"
        hint={hint}
        onChange={onZipCodeChange}
      />
      <FieldAutocomplete<Values> name="address.neighborhood" label="Colonia" options={neighborhoods} createLabel="Usar" maxLength={120} />
      <FieldText<Values> name="address.city" label="Municipio" maxLength={120} />
      <FieldState<Values> name="address.state" countryName="address.country" />
    </>
  );
}

/** El NIP recién generado: se muestra UNA vez para entregarlo al empleado. */
export function NipDialog({ employeeNumber, nip, onClose }: { employeeNumber: number; nip: string; onClose: () => void }) {
  return (
    <SecretDialog
      title={`NIP del empleado #${employeeNumber}`}
      message="Entrégalo al empleado. Con su número y este NIP entra al sistema. También checa con él si no tiene contraseña de checador. No se vuelve a mostrar."
      secret={nip}
      large
      copiedLabel="Copiado"
      onClose={onClose}
    />
  );
}

/**
 * Alta y ficha de un empleado. Los campos ocultos por permiso no se pintan (el back los manda en null) y los de
 * solo lectura quedan bloqueados. El PATCH manda solo lo que cambió. Al darlo de alta se muestra UNA vez su NIP.
 */
export default function EmployeeForm({
  employee,
  options,
  users,
  withBranches,
  canEdit,
  fieldAccess,
  records,
  scheduleShifts,
  today,
  initialTab,
  wageHistory,
  levels,
}: {
  employee?: IEmployee;
  options: IEmployeeFormOptions;
  // Usuarios para ligar; null si no se pudieron leer
  users: IUserOption[] | null;
  // La empresa tiene Sucursales
  withBranches: boolean;
  // Puede editar (en el alta, crear)
  canEdit: boolean;
  fieldAccess: FieldAccess;
  // Expediente (pestaña Documentos): solo en un empleado que ya existe y con permiso de leerlo
  records?: ComponentProps<typeof EmployeeDocuments> | null;
  // Turnos activos para el horario (con sus días si el usuario puede ver la Configuración)
  scheduleShifts: ScheduleShiftOption[];
  // Hoy en la zona de la empresa (YYYY-MM-DD)
  today: string;
  // Pestaña con que abre la ficha (?tab=, ej. documents desde un aviso de la campana); si no existe, Datos generales
  initialTab?: string;
  // "Ver historial" junto al salario diario: con permiso de ver Salarios (zona de la empresa para las fechas)
  wageHistory?: { timeZone: string } | null;
  // Jerarquía de la empresa: nombre, orden y uso de los cargos
  levels: IHierarchyLevel[];
}) {
  const isCreate = !employee;
  const router = useRouter();
  const [requestedTab, setTab] = useState(initialTab || "general");
  const initialValues = toEmployeeValues(employee, fieldAccess);
  const methods = useZodForm(employeeSchema, { defaultValues: initialValues });
  const showError = useActionError(methods.setError, mapField);
  const [departmentId, participates] = useWatch({ control: methods.control, name: ["departmentId", "reportsParticipation.active"] });
  // NIP recién generado en el alta (y la ficha a la que se va al cerrar)
  const [nip, setNip] = useState<{ nip: string; employeeNumber: number; id: string } | null>(null);

  // Activos de form-options, más los que ya tenía el empleado aunque estén archivados (se conservan)
  const withCurrent = (list: { id: string; name: string }[], current: { id: string; name: string } | null | undefined): Many2oneOption[] => {
    const items = list.map((item) => ({ value: item.id, label: item.name }));
    return current && !items.some((item) => item.value === current.id) ? [...items, { value: current.id, label: `${current.name} (archivado)` }] : items;
  };
  const departmentOptions = withCurrent(options.departments, employee?.department);
  const positionOptions = withCurrent(
    options.positions.filter((position) => position.departmentId === departmentId),
    employee?.position && employee.departmentId === departmentId ? employee.position : null,
  );
  const branchOptions = options.branches.map((branch) => ({ value: branch.id, label: branch.name, hint: branch.code }));
  const userOptions: Many2oneOption[] = [
    { value: NO_USER, label: "Sin usuario" },
    ...(users ?? []).map((user) => ({ value: user.id, label: user.name, hint: user.email })),
  ];

  // Un grupo con todos sus campos ocultos no se pinta (quedaría el título solo)
  const visible = (...fields: string[]) => fields.some((field) => fieldAccess[field] !== "hidden");
  const restricted = isCreate ? Object.keys(fieldAccess) : [...Object.keys(fieldAccess), ...SCHEDULE_FIELDS];
  const tabs: FormTab[] = [
    { id: "general", label: "Datos generales" },
    { id: "job", label: "Puesto y nómina" },
    // Permiso del campo Horario (shiftId): oculto = sin pestaña; solo lectura = sin "Cambiar horario"
    { id: "schedule", label: "Horario", hidden: fieldAccess.shiftId === "hidden" },
    { id: "contacts", label: "Contactos de emergencia", hidden: fieldAccess.emergencyContacts === "hidden" },
    { id: "access", label: "Acceso", hidden: fieldAccess.userId === "hidden" },
    { id: "documents", label: "Documentos", hidden: isCreate || !records },
  ];
  // Una pestaña de la URL que no existe o está oculta abre Datos generales
  const tab = tabs.some((item) => item.id === requestedTab && !item.hidden) ? requestedTab : "general";
  const onDocuments = tab === "documents" && !!records;
  // En la edición, el horario va fuera del formulario general (guarda por su lado)
  const onSchedule = tab === "schedule" && !isCreate;
  const outside = onDocuments || onSchedule;

  const onSubmit = async (values: EmployeeSchemaType) => {
    const input = toEmployeeInput(values);
    // Lo guardado, para mandar solo lo que cambió (si lo guardado ya no pasa la validación, va todo lo permitido)
    const saved = employee ? employeeSchema.safeParse(initialValues) : null;
    const previous = saved?.success ? toEmployeeInput(saved.data) : null;
    const body = changedFields(input, previous, restricted);
    // En el alta el cargo solo va si se eligió uno (y si el campo no está restringido)
    const createBody = { ...input };
    if (createBody.departmentRole === null || fieldAccess.departmentRole) delete createBody.departmentRole;
    if (!isCreate && !Object.keys(body).length) return;
    if (!(await modalConfirm(isCreate ? "¿Seguro que quieres dar de alta al empleado?" : "¿Seguro que quieres guardar los cambios del empleado?"))) {
      return false;
    }

    const save = (replaceDepartmentRole?: true) => {
      const extra = replaceDepartmentRole ? { replaceDepartmentRole } : {};
      return withLoading(
        employee ? updateEmployee(employee.id, { ...body, ...extra }) : createEmployee({ ...createBody, ...extra }),
        "Guardando empleado...",
      );
    };
    let res = await save();
    // El cargo ya es de otra persona: se confirma y se reenvía el mismo body con el reemplazo (en el alta el 409 llega
    // antes de crear nada, así que no se duplica)
    const roleConflict = res.status === 409 && res.fieldErrors?.find((error) => error.field === "departmentRole");
    if (!res.success && roleConflict) {
      const replace = await modalConfirm(roleConflict.message, { title: "¿Reemplazar el cargo?", confirmText: "Reemplazar", cancelText: "Cancelar" });
      if (!replace) return false;
      res = await save(true);
    }
    if (!res.success) {
      // 409 de número o usuario ligado repetidos: se marca en su campo igual que un error de validación
      await showError(res.status === 409 && res.fieldErrors?.length ? { ...res, status: 400 } : res);
      return false;
    }
    // Al ligar un usuario sin permisos de RH, el back le da la plantilla base: el mensaje lo dice
    if (res.dataExtra?.permissionTemplateApplied === true) await modalSuccess(res.message);
    const createdNip = res.dataExtra?.nip;
    if (isCreate && typeof createdNip === "string" && res.data) {
      setTab("general");
      setNip({ nip: createdNip, employeeNumber: res.data.employeeNumber, id: res.data.id });
      return;
    }
    router.refresh();
  };

  return (
    <>
      {/* En Documentos el formulario se oculta sin desmontarse: no se pierden cambios sin guardar ni aplican sus
          botones Editar / Guardar / Cancelar (el expediente guarda cada acción por separado) */}
      <div hidden={outside}>
      <FormLayout
        methods={methods}
        onSubmit={onSubmit}
        readMode={!isCreate}
        canEdit={canEdit}
        resetAfterSave={isCreate}
        fieldAccess={fieldAccess}
      >
        <FormTabs tabs={tabs} value={tab} onChange={setTab} />
        <FormFields disabled={!canEdit}>
          {/* Las pestañas se ocultan sin desmontar: sus campos siguen en la validación */}
          <div className={tab === "general" ? "flex flex-col gap-6" : "hidden"}>
            <FormGroup title="Datos generales" md={3}>
              <FieldText<Values>
                name="employeeNumber"
                label="Número de empleado"
                inputMode="numeric"
                maxLength={9}
                placeholder={isCreate ? "El siguiente disponible" : undefined}
                info="Es el mismo número del checador y con él entra el empleado. Vacío = el siguiente disponible."
              />
              {/* Solo en el alta: en la ficha se consulta, cambia o quita con su botón */}
              {isCreate && !fieldAccess.checkerPassword && (
                <FieldText<Values>
                  name="checkerPassword"
                  label="Contraseña de checador"
                  inputMode="numeric"
                  maxLength={8}
                  hint="De 4 a 8 dígitos, para checar en la tablet. Si la dejas vacía, checa con su NIP."
                />
              )}
              <FieldText<Values> name="firstName" label="Nombre(s) *" maxLength={80} />
              <FieldText<Values> name="lastName" label="Apellidos *" maxLength={80} />
              <FieldText<Values> name="email" label="Correo personal" maxLength={254} inputMode="email" />
              <FieldText<Values> name="phone" label="Celular" maxLength={30} inputMode="tel" hint="10 dígitos" />
              <FieldText<Values> name="homePhone" label="Teléfono fijo" maxLength={30} inputMode="tel" hint="10 dígitos" />
              <FieldDate<Values> name="birthDate" label="Fecha de nacimiento" />
              <FieldMany2one<Values> name="gender" label="Sexo" options={GENDER_OPTIONS} allowClear />
              <FieldMany2one<Values> name="nationality" label="Nacionalidad" options={NATIONALITY_OPTIONS} allowCreate allowClear maxLength={50} />
            </FormGroup>

            <FormGroup title="Datos fiscales" md={3}>
              <FieldText<Values> name="curp" label="CURP" maxLength={18} className="uppercase" hint="18 caracteres" />
              <FieldText<Values> name="rfc" label="RFC" maxLength={13} className="uppercase" hint="Persona física, 13 caracteres" />
              <FieldText<Values>
                name="nss"
                label="NSS"
                maxLength={11}
                inputMode="numeric"
                hint="De 5 a 11 dígitos"
                info="Número de seguridad social del IMSS. Normalmente son 11 dígitos; se aceptan desde 5."
              />
            </FormGroup>

            <ConditionalRender cond={visible("address")}>
              <FormGroup title="Domicilio" md={3}>
                <EmployeeAddressFields />
              </FormGroup>
            </ConditionalRender>

            <ConditionalRender cond={visible("bloodType", "healthStatus")}>
              <FormGroup title="Salud" md={3}>
                <FieldMany2one<Values>
                  name="bloodType"
                  label="Tipo de sangre"
                  options={BLOOD_TYPE_OPTIONS}
                  placeholder="Desconocido"
                  allowClear
                />
                <FieldText<Values> name="healthStatus" label="Estado de salud" maxLength={200} />
              </FormGroup>
            </ConditionalRender>

            <ConditionalRender cond={visible("education", "skills", "sons", "daughters")}>
              <FormGroup title="Formación y familia" md={3}>
                <FieldMany2one<Values>
                  name="education"
                  label="Formación académica"
                  options={EDUCATION_OPTIONS}
                  allowCreate
                  allowClear
                  maxLength={300}
                />
                {/* Texto y no FieldNumber: ese pone 0 al dejarlo vacío, y aquí vacío es "sin dato" */}
                <FieldText<Values> name="sons" label="Hijos" maxLength={2} inputMode="numeric" />
                <FieldText<Values> name="daughters" label="Hijas" maxLength={2} inputMode="numeric" />
                <FormCol md={2}>
                  <FieldTextarea<Values> name="skills" label="Habilidades" maxLength={500} />
                </FormCol>
              </FormGroup>
            </ConditionalRender>

            <ConditionalRender cond={visible("comments")}>
              <FormGroup title="Observaciones" md={3}>
                <FormCol md={2}>
                  <FieldTextarea<Values> name="comments" label="Observaciones" maxLength={1000} />
                </FormCol>
              </FormGroup>
            </ConditionalRender>
          </div>

          <div className={tab === "job" ? "flex flex-col gap-6" : "hidden"}>
            <FormGroup title="Puesto" md={3}>
              <FieldMany2one<Values>
                name="departmentId"
                label="Departamento"
                options={departmentOptions}
                allowClear
                // El puesto y el cargo son del departamento: al cambiarlo se limpian
                onChange={(_, form) => {
                  form.setValue("positionId", null, { shouldDirty: true });
                  form.setValue("departmentRole", NO_DEPARTMENT_ROLE, { shouldDirty: true });
                }}
              />
              <FieldMany2one<Values>
                name="positionId"
                label="Puesto"
                options={positionOptions}
                allowClear
                placeholder={departmentId ? "Selecciona..." : "Elige primero el departamento"}
              />
              {/* Oculto por permiso: ni el hueco (el fieldset ocuparía su columna) */}
              <ConditionalRender cond={fieldAccess.departmentRole !== "hidden"}>
                <DepartmentRoleField
                  departmentId={departmentId ?? null}
                  levels={levels}
                  departmentName={departmentOptions.find((option) => option.value === departmentId)?.label ?? null}
                />
              </ConditionalRender>
              {/* Sin permiso propio: se oculta con el departamento, o si la empresa no usa ese cargo */}
              <ConditionalRender cond={!isCreate && visible("departmentId") && levels.some((level) => level.role === "leader" && level.enabled)}>
                <LeaderField
                  label={departmentRoleLabel("leader", levels, employee?.department?.name)}
                  leader={employee?.leader}
                  stale={(departmentId ?? null) !== (employee?.departmentId ?? null)}
                />
              </ConditionalRender>
              <ConditionalRender cond={withBranches}>
                <FieldMany2one<Values> name="branchId" label="Sucursal" options={branchOptions} allowClear />
              </ConditionalRender>
              <FieldDate<Values>
                name="hireDate"
                label="Fecha de ingreso *"
                info="La antigüedad (vacaciones) se cuenta desde aquí. Después de un reingreso es la fecha del reingreso."
              />
            </FormGroup>

            <ConditionalRender cond={visible("companyPhone", "companyPhoneExtension", "companyEmail")}>
              <FormGroup title="Contacto en la empresa" md={3}>
                <FieldText<Values> name="companyPhone" label="Teléfono de oficina" maxLength={30} inputMode="tel" hint="10 dígitos" />
                <FieldText<Values> name="companyPhoneExtension" label="Extensión" maxLength={10} inputMode="numeric" />
                <FieldText<Values>
                  name="companyEmail"
                  label="Correo de la empresa"
                  maxLength={254}
                  inputMode="email"
                  info="Aquí llegan los correos de sus incidencias. Sin él se usa el personal o el de su usuario ligado."
                />
              </FormGroup>
            </ConditionalRender>

            <ConditionalRender cond={visible("dailyWage", "payrollKey", "aspelNoiKey")}>
              <FormGroup title="Nómina" md={3}>
                <div className="flex flex-col gap-1">
                  <FieldNumber<Values>
                    name="dailyWage"
                    label="Salario diario"
                    widget="monetary"
                    info="Solo lo ven quienes tienen permiso. Se usa en los cálculos de nómina."
                  />
                  {/* Historial del salario (Salarios): solo con permiso de verlo y el campo visible */}
                  {employee && wageHistory && fieldAccess.dailyWage !== "hidden" && (
                    <WageHistoryButton
                      employeeId={employee.id}
                      employeeName={`#${employee.employeeNumber} ${employee.fullName}`}
                      timeZone={wageHistory.timeZone}
                    />
                  )}
                </div>
                <FieldText<Values>
                  name="payrollKey"
                  label="Clave de nómina (CONTPAQi)"
                  maxLength={20}
                  info="Clave del empleado en tu sistema de nómina (ej. NOMIPAQ)."
                />
                <FieldText<Values> name="aspelNoiKey" label="Clave Aspel NOI" maxLength={50} />
              </FormGroup>
            </ConditionalRender>

            <ConditionalRender cond={visible("voucherUid", "voucherCardNumber")}>
              <FormGroup title="Vales de despensa" md={3}>
                <FieldText<Values> name="voucherUid" label="UID" maxLength={50} />
                {/* maxLength holgado: se puede pegar con espacios o guiones */}
                <FieldText<Values>
                  name="voucherCardNumber"
                  label="Número de tarjeta"
                  maxLength={40}
                  inputMode="numeric"
                  hint="De 4 a 20 dígitos"
                />
              </FormGroup>
            </ConditionalRender>

            <ConditionalRender cond={visible("anniversaryLetter")}>
              <FormGroup title="Administración laboral" md={3}>
                <FieldMany2one<Values>
                  name="anniversaryLetter"
                  label="Carta de aniversario"
                  options={ANNIVERSARY_LETTER_OPTIONS}
                  allowClear
                />
              </FormGroup>
            </ConditionalRender>

            <FormGroup
              title="Participación en cálculos"
              info="Apagado: el empleado no entra en faltas automáticas, prenómina, vales, bonos ni reportes del checador, pero puede checar y sus datos de RH siguen igual. Sirve para dar de alta la empresa por etapas. Desde: a partir de qué día participa (vacío = siempre)."
              md={3}
            >
              <FieldBoolean<Values> name="reportsParticipation.active" label="Participa en cálculos" variant="toggle" />
              {/* Apagado no participa en ninguna fecha: "Desde" solo aplica encendido */}
              <ConditionalRender cond={!!participates}>
                <FieldDate<Values> name="reportsParticipation.since" label="Desde" placeholder="Siempre" />
              </ConditionalRender>
            </FormGroup>
          </div>

          {/* Solo en el alta: en la edición la pestaña Horario va fuera del formulario */}
          <ConditionalRender cond={isCreate}>
            <div className={tab === "schedule" ? "flex flex-col gap-2" : "hidden"}>
              <h3 className="border-base-300 flex items-center gap-1 border-b pb-1 text-base font-semibold">Horario *</h3>
              <p className="text-base-content/70 text-sm">
                Obligatorio. Aplica desde la fecha de ingreso y se usa para el checador, retardos, faltas, prenómina, vales y bonos.
              </p>
              <SchedulePicker<Values> shifts={scheduleShifts} daysName="customDays" />
            </div>
          </ConditionalRender>

          <div className={tab === "contacts" ? "" : "hidden"}>
            <FieldRestricted name="emergencyContacts">
              <FieldOne2many<Values>
                name="emergencyContacts"
                label="Contactos de emergencia"
                hint="Hasta 5"
                max={5}
                addLabel="Agregar contacto"
                emptyText="Sin contactos de emergencia."
                newRow={newContact}
                columns={[
                  {
                    key: "name",
                    label: "Nombre",
                    className: "min-w-48",
                    render: (path) => <FieldText<Values> name={`${path}.name` as "emergencyContacts.0.name"} maxLength={100} />,
                  },
                  {
                    key: "kinship",
                    label: "Parentesco",
                    className: "min-w-36",
                    render: (path) => (
                      <FieldMany2one<Values>
                        name={`${path}.kinship` as "emergencyContacts.0.kinship"}
                        options={KINSHIP_OPTIONS}
                        allowCreate
                        maxLength={40}
                      />
                    ),
                  },
                  {
                    key: "phone",
                    label: "Teléfono",
                    className: "min-w-36",
                    render: (path) => (
                      <FieldText<Values> name={`${path}.phone` as "emergencyContacts.0.phone"} maxLength={30} inputMode="tel" />
                    ),
                  },
                ]}
              />
            </FieldRestricted>
          </div>

          <div className={tab === "access" ? "flex flex-col gap-4" : "hidden"}>
            <FormGroup md={2}>
              <FieldMany2one<Values>
                name="userId"
                label="Usuario ligado"
                options={userOptions}
                hint={users ? undefined : "No se pudo leer la lista de usuarios"}
                info="Con usuario ligado, el empleado entra solo con el correo y contraseña de ese usuario y ve también sus pantallas de empleado. Sin usuario, entra con su número y su NIP o contraseña."
              />
            </FormGroup>
          </div>
        </FormFields>
      </FormLayout>
      </div>

      {/* Fuera del <form>: sus modales tienen formularios propios */}
      {onDocuments && records && (
        <div className="flex flex-col gap-2">
          <FormTabs tabs={tabs} value={tab} onChange={setTab} />
          <EmployeeDocuments {...records} />
        </div>
      )}

      {onSchedule && employee && (
        <div className="flex flex-col gap-2">
          <FormTabs tabs={tabs} value={tab} onChange={setTab} />
          <EmployeeSchedule
            employee={employee}
            shifts={scheduleShifts}
            today={today}
            canEdit={canEdit && fieldAccess.shiftId !== "readonly"}
          />
        </div>
      )}

      {nip && (
        <NipDialog
          employeeNumber={nip.employeeNumber}
          nip={nip.nip}
          onClose={() => {
            const id = nip.id;
            setNip(null);
            router.push(employeeHref(id));
          }}
        />
      )}
    </>
  );
}
