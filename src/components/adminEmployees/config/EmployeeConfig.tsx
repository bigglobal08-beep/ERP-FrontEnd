"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import ConditionalRender from "@/components/ui/ConditionalRender";
import FormTabs, { type FormTab } from "@/components/ui/form/FormTabs";
import StateMessage from "@/components/ui/StateMessage";
import WhatsappModuleTab from "@/components/whatsapp/WhatsappModuleTab";
import type {
  EmployeeSettingsSection,
  IEmployeeSettings,
  IEmployeeRef,
  IHoliday,
  IPayPeriod,
  IPermissionType,
  IPeriodsRescheduled,
  IShift,
} from "@/lib/adminEmployees/interface";
import type { IDocumentSettings } from "@/lib/adminEmployees/documentSettings";
import type { IDocType } from "@/lib/adminEmployees/records";
import { DOCUMENTS_FIELD } from "@/lib/adminEmployees/documentSettings";
import { FIXED_BONUSES_FIELD, type IFixedBonus } from "@/lib/adminEmployees/benefits";
import { EMAILS_FIELD, type IRhEmailSettings } from "@/lib/adminEmployees/rhEmails";
import type { ActionResponse } from "@/lib/definitions";
import type { IModuleAccess } from "@/lib/tenantAuth/interface";
import ApproversTab from "./ApproversTab";
import { AnnualPremiumForm, AttendanceBonusForm, VouchersForm } from "./BenefitsForms";
import DocTypesTab from "./DocTypesTab";
import DocumentsTab from "./DocumentsTab";
import EmailsTab from "./EmailsTab";
import FixedBonusesTab from "./FixedBonusesTab";
import HierarchyForm from "./HierarchyForm";
import HolidaysTab from "./HolidaysTab";
import PayrollTab from "./PayrollTab";
import PermissionTypesTab from "./PermissionTypesTab";
import RecordForm from "./RecordForm";
import { AbsencesForm, ActsForm, AttendanceForm, /* CertificatesForm, */ GeneralForm, OvertimeForm, PenaltiesForm, PrepayrollForm } from "./RuleForms";
import { SettingsSavedContext } from "./SettingsSection";
import ShiftsTab from "./ShiftsTab";
import VacationsForm from "./VacationsForm";

type TabId = EmployeeSettingsSection | "holidays" | "shifts" | "permissionTypes" | "docTypes" | "documents" | "fixedBonuses" | "emails" | "whatsapp";

const SECTION_TABS: { id: EmployeeSettingsSection; label: string }[] = [
  { id: "general", label: "General" },
  { id: "hierarchy", label: "Jerarquía" },
  { id: "payroll", label: "Periodos de nómina" },
  { id: "attendance", label: "Checador" },
  { id: "absences", label: "Faltas" },
  { id: "vacations", label: "Vacaciones" },
  { id: "overtime", label: "Horas extras" },
  { id: "prepayroll", label: "Prenómina" },
  { id: "acts", label: "Actas de inasistencia" },
  { id: "penalties", label: "Penalizaciones" },
  // CONSTANCIAS OCULTAS
  // { id: "certificates", label: "Constancias" },
  { id: "record", label: "Expediente" },
  { id: "approvers", label: "Aprobadores" },
  { id: "vouchers", label: "Vales" },
  { id: "attendanceBonus", label: "Bono de asistencia" },
  { id: "annualPremium", label: "Prima anual" },
];

const CATALOG_TABS: { id: TabId; label: string }[] = [
  { id: "holidays", label: "Festivos" },
  { id: "shifts", label: "Turnos" },
  { id: "permissionTypes", label: "Tipos de permiso" },
  { id: "docTypes", label: "Tipos de documento" },
];

/**
 * Configuración de Administración de empleados: una pestaña por sección de reglas (cada una guarda solo la suya)
 * y los catálogos. Las secciones ocultas por permiso no se muestran (el back las manda en null); las de solo
 * lectura se ven sin botón Guardar.
 */
export default function EmployeeConfig({
  settings: initialSettings,
  periods,
  holidays,
  shifts,
  permissionTypes,
  access,
  year,
  currentYear,
  today,
  initialTab,
  approverRefs,
  documents,
  docTypes,
  fixedBonuses,
  emails,
  userEmail,
  isOwner,
}: {
  settings: IEmployeeSettings;
  periods: ActionResponse<IPayPeriod[]>;
  holidays: ActionResponse<IHoliday[]>;
  shifts: ActionResponse<IShift[]>;
  permissionTypes: ActionResponse<IPermissionType[]>;
  access: IModuleAccess;
  year: number;
  currentYear: number;
  // Hoy en la zona de la empresa (YYYY-MM-DD)
  today: string;
  initialTab?: string;
  // Nombre y número de los empleados ya guardados (aprobadores y montos especiales de vales)
  approverRefs: IEmployeeRef[];
  // Formatos de incidencias; null si el campo documents está oculto para el usuario (no se pidieron)
  documents: ActionResponse<IDocumentSettings> | null;
  docTypes: ActionResponse<IDocType[]>;
  // Bonos fijos; null si el campo fixedBonuses está oculto para el usuario (no se pidieron)
  fixedBonuses: ActionResponse<IFixedBonus[]> | null;
  // Correos de RH; null si el campo emails está oculto para el usuario (no se pidieron)
  emails: ActionResponse<IRhEmailSettings> | null;
  // Correo de quien entra: destino por defecto de "Enviar prueba"
  userEmail: string;
  // WhatsApp lo configura solo el dueño: a los demás no se les muestra ni se pide al back
  isOwner: boolean;
}) {
  const router = useRouter();
  // Lo que regresó el back al guardar: no hace falta volver a pedir la configuración
  const [settings, setSettings] = useState(initialSettings);

  // != null: una sección que el back todavía no manda (undefined) tampoco se muestra
  const isVisible = (section: EmployeeSettingsSection) => settings[section] != null && access.fields[section] !== "hidden";
  const isEditable = (section: EmployeeSettingsSection) => access.update && access.fields[section] !== "readonly";

  const tabs: FormTab[] = [
    ...SECTION_TABS.map((tab) => ({ ...tab, hidden: !isVisible(tab.id) })),
    ...CATALOG_TABS,
    { id: "fixedBonuses", label: "Bonos fijos", hidden: !fixedBonuses },
    { id: "documents", label: "Formatos", hidden: !documents },
    { id: "emails", label: "Correos", hidden: !emails },
    { id: "whatsapp", label: "WhatsApp", hidden: !isOwner },
  ];
  const visibleIds = tabs.filter((tab) => !tab.hidden).map((tab) => tab.id as TabId);
  const [selected, setTab] = useState<TabId>(
    initialTab && visibleIds.includes(initialTab as TabId) ? (initialTab as TabId) : visibleIds[0],
  );

  // Si al refrescar le quitaron el permiso de la pestaña abierta, pasa a la primera visible
  const tab = visibleIds.includes(selected) ? selected : visibleIds[0];

  // La pestaña va en la URL sin navegar (no vuelve a pedir datos): sirve para recargar o compartir el enlace
  const changeTab = (id: string) => {
    setTab(id as TabId);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", id);
    window.history.replaceState(null, "", `?${params.toString()}`);
  };

  const canEditFixedBonuses = access.fields[FIXED_BONUSES_FIELD] !== "readonly";

  const onSaved = (saved: IEmployeeSettings, rescheduled: IPeriodsRescheduled | null) => {
    setSettings(saved);
    // Con periodos reprogramados se vuelve a pedir la tabla de periodos
    if (rescheduled) router.refresh();
  };

  // Cada formulario se vuelve a montar solo cuando cambian los datos de su sección (no se pierden cambios de otras pestañas)
  const panel = (id: TabId, content: ReactNode) => (
    <div role="tabpanel" hidden={tab !== id}>
      {content}
    </div>
  );
  const {
    general,
    hierarchy,
    payroll,
    attendance,
    absences,
    vacations,
    overtime,
    prepayroll,
    acts,
    penalties,
    // certificates,
    approvers,
    vouchers,
    attendanceBonus,
    annualPremium,
    record,
  } = settings;

  return (
    <SettingsSavedContext value={onSaved}>
      <FormTabs tabs={tabs} value={tab} onChange={changeTab} />

      <ConditionalRender cond={!!general && isVisible("general")}>
        {general && panel("general", <GeneralForm key={JSON.stringify(general)} values={general} editable={isEditable("general")} payrollFrequency={payroll?.frequency ?? null} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!hierarchy && isVisible("hierarchy")}>
        {hierarchy && panel("hierarchy", <HierarchyForm key={JSON.stringify(hierarchy)} values={hierarchy} editable={isEditable("hierarchy")} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!payroll && isVisible("payroll")}>
        {payroll &&
          panel(
            "payroll",
            <PayrollTab values={payroll} editable={isEditable("payroll")} periods={periods} year={year} currentYear={currentYear} canCreate={access.create} />,
          )}
      </ConditionalRender>
      <ConditionalRender cond={!!attendance && isVisible("attendance")}>
        {attendance && panel("attendance", <AttendanceForm key={JSON.stringify(attendance)} values={attendance} editable={isEditable("attendance")} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!absences && isVisible("absences")}>
        {absences && panel("absences", <AbsencesForm key={JSON.stringify(absences)} values={absences} editable={isEditable("absences")} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!vacations && isVisible("vacations")}>
        {vacations &&
          panel(
            "vacations",
            <VacationsForm key={JSON.stringify(vacations)} values={vacations} editable={isEditable("vacations")} lftTable={settings.lftVacationTable} />,
          )}
      </ConditionalRender>
      <ConditionalRender cond={!!overtime && isVisible("overtime")}>
        {overtime && panel("overtime", <OvertimeForm key={JSON.stringify(overtime)} values={overtime} editable={isEditable("overtime")} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!prepayroll && isVisible("prepayroll")}>
        {prepayroll && panel("prepayroll", <PrepayrollForm key={JSON.stringify(prepayroll)} values={prepayroll} editable={isEditable("prepayroll")} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!acts && isVisible("acts")}>
        {acts && panel("acts", <ActsForm key={JSON.stringify(acts)} values={acts} editable={isEditable("acts")} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!penalties && isVisible("penalties")}>
        {penalties && panel("penalties", <PenaltiesForm key={JSON.stringify(penalties)} values={penalties} editable={isEditable("penalties")} />)}
      </ConditionalRender>
      {/* CONSTANCIAS OCULTAS
      <ConditionalRender cond={!!certificates && isVisible("certificates")}>
        {certificates &&
          panel("certificates", <CertificatesForm key={JSON.stringify(certificates)} values={certificates} editable={isEditable("certificates")} />)}
      </ConditionalRender>
      */}
      <ConditionalRender cond={!!record && isVisible("record")}>
        {record && panel("record", <RecordForm key={JSON.stringify(record)} values={record} editable={isEditable("record")} />)}
      </ConditionalRender>
      <ConditionalRender cond={!!approvers && isVisible("approvers")}>
        {approvers &&
          panel(
            "approvers",
            <ApproversTab key={JSON.stringify(approvers)} values={approvers} editable={isEditable("approvers")} known={approverRefs} />,
          )}
      </ConditionalRender>
      <ConditionalRender cond={!!vouchers && isVisible("vouchers")}>
        {vouchers &&
          panel(
            "vouchers",
            <VouchersForm
              key={JSON.stringify(vouchers)}
              values={vouchers}
              editable={isEditable("vouchers")}
              payrollFrequency={payroll?.frequency ?? null}
              known={approverRefs}
            />,
          )}
      </ConditionalRender>
      <ConditionalRender cond={!!attendanceBonus && isVisible("attendanceBonus")}>
        {attendanceBonus &&
          panel(
            "attendanceBonus",
            <AttendanceBonusForm key={JSON.stringify(attendanceBonus)} values={attendanceBonus} editable={isEditable("attendanceBonus")} />,
          )}
      </ConditionalRender>
      <ConditionalRender cond={!!annualPremium && isVisible("annualPremium")}>
        {annualPremium &&
          panel(
            "annualPremium",
            <AnnualPremiumForm key={JSON.stringify(annualPremium)} values={annualPremium} editable={isEditable("annualPremium")} />,
          )}
      </ConditionalRender>

      {panel(
        "holidays",
        <HolidaysTab holidays={holidays} year={year} currentYear={currentYear} canCreate={access.create} canUpdate={access.update} canDelete={access.delete} />,
      )}
      {panel(
        "shifts",
        <ShiftsTab
          shifts={shifts}
          today={today}
          canCreate={access.create}
          canUpdate={access.update}
        />,
      )}
      <ConditionalRender cond={!!documents}>
        {documents &&
          panel(
            "documents",
            <DocumentsTab documents={documents} editable={access.update && access.fields[DOCUMENTS_FIELD] !== "readonly"} />,
          )}
      </ConditionalRender>
      <ConditionalRender cond={!!emails}>
        {emails &&
          panel(
            "emails",
            emails.success && emails.data ? (
              <EmailsTab settings={emails.data} editable={access.update && access.fields[EMAILS_FIELD] !== "readonly"} userEmail={userEmail} />
            ) : (
              <StateMessage variant="error" message={emails.message} />
            ),
          )}
      </ConditionalRender>
      {/* Se monta al abrirla: hasta entonces no pide nada */}
      <ConditionalRender cond={isOwner && tab === "whatsapp"}>
        {panel("whatsapp", <WhatsappModuleTab scope="tenant" module="admin-employees" />)}
      </ConditionalRender>
      {panel("docTypes", <DocTypesTab types={docTypes} canCreate={access.create} canUpdate={access.update} />)}
      {panel("permissionTypes", <PermissionTypesTab types={permissionTypes} canCreate={access.create} canUpdate={access.update} />)}
      <ConditionalRender cond={!!fixedBonuses}>
        {fixedBonuses &&
          panel(
            "fixedBonuses",
            <FixedBonusesTab
              bonuses={fixedBonuses}
              canCreate={access.create && canEditFixedBonuses}
              canUpdate={access.update && canEditFixedBonuses}
            />,
          )}
      </ConditionalRender>
    </SettingsSavedContext>
  );
}
