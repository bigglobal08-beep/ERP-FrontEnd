import {
  AlarmClock, Award, Banknote, Barcode, Bell, BookOpen, Boxes, Briefcase, Building, Building2, Cake, Calendar, CalendarCheck,
  CalendarClock, CalendarDays, CalendarX, Calculator, Car, CircleDollarSign, CircleHelp, CircleUserRound, ClipboardList, Clock, CloudUpload, Coins,
  Copy, Cpu, CreditCard, Droplet, FileBadge, FileKey, FileText, Flag, Gavel, Globe, GraduationCap, Hash, Heart, HeartPulse, House, IdCard, Image,
  Landmark, Layers, ListChecks, ListOrdered, LogIn, LogOut, Mail, MapPin, MapPinned, MessageSquare, Monitor, Network, Package, Palette,
  Percent, PenLine, Phone, Pin, Receipt, ReceiptText, RefreshCw, Repeat, Ruler, Scale, Server, Settings2, Shapes, ShieldCheck, ShoppingCart, Smartphone,
  Sparkles, Store, Tag, Truck, User, UserCheck, UserRound, UserRoundCog, Users, Utensils, VenusAndMars, Wallet, Warehouse, Weight, KeyRound,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";

// Color por tipo de dato. Clases completas para que Tailwind las detecte al escanear
const TONES = {
  person: "text-primary",
  info: "text-info",
  good: "text-success",
  key: "text-warning",
  alert: "text-error",
  neutral: "text-base-content/60",
};

type Rule = [pattern: RegExp, icon: LucideIcon, tone: keyof typeof TONES];

/**
 * Ícono de cada dato según su etiqueta (en minúsculas y sin acentos). Gana la primera regla que coincide: las
 * específicas van antes que las generales. Un dato nuevo de cualquier módulo se agrega aquí.
 */
const RULES: Rule[] = [
  // Acceso y seguridad
  [/contrasena|\bnip\b|^pin$/, KeyRound, "key"],
  [/llave privada/, FileKey, "key"],
  [/certificado|timbre|proveedor de timbrado/, FileBadge, "info"],
  [/\bfirma|pagare/, PenLine, "person"],
  [/^permisos?$|^rol$|puede revisar|autorizan|segmento/, ShieldCheck, "key"],

  // Contacto y ubicación
  [/correo|asunto|responder a|^para$|^con copia$|copia oculta|remitente/, Mail, "info"],
  [/celular|imei|whatsapp|phone number/, Smartphone, "good"],
  [/telefono/, Phone, "person"],
  [/^extension$/, Network, "good"],
  [/codigos? postal|\bcp\b/, MapPinned, "alert"],
  [/^(numero|no\.) (exterior|interior)$/, Hash, "neutral"],
  [/calle|colonia|domicilio|direccion de entrega|entregar en|acepta traspasos|donde se muestra/, House, "alert"],
  [/municipio|ciudad|^estados? \(/, Building, "alert"],
  [/pais|nacionalidad|extranjero|idioma/, Flag, "good"],
  [/zona horaria/, Globe, "info"],
  [/ubicacion|^lugar$|^ruta$|centro de trabajo/, MapPin, "alert"],

  // Equipos de cómputo
  [/tarjeta de video|procesador|\bram\b|arquitectura|almacenamiento|id de dispositivo|id de producto/, Cpu, "info"],
  [/sistema operativo|version del sistema|hostname|cuenta del equipo|esta tablet|checador/, Monitor, "info"],
  [/servidor smtp|puerto|\bdns\b|\bip\b|\bmac\b|vlan|gateway|^tls|subdominio|^ambiente/, Server, "info"],

  [/faltante|que falta|no llego|no entrego/, Package, "key"],
  [/^que se cuenta|participa/, ListChecks, "good"],
  [/retardo|tolerancia|anticipacion para/, AlarmClock, "key"],

  // Dinero y facturación (antes que las fechas: "tipo de cambio del dia")
  [/tipo de cambio|pesos por dolar|como cambia/, RefreshCw, "info"],
  [/salario|sueldo|importe|monto|^valor$|\bprima\b|bono|anticipos|pesos por dia|^precio|^total$|^saldo|minimo/, Banknote, "good"],
  [/moneda/, Coins, "good"],
  [/lista de precios/, Tag, "good"],
  [/descuent|descuento|porcentaje|tasa|excedente|diferencia aceptada/, Percent, "key"],
  [/tarjeta|\buid\b(?!.*factura)|vales/, CreditCard, "good"],
  [/clabe|swift|banco|^titular$|cuenta/, Landmark, "good"],
  [/limite de credito/, Wallet, "key"],
  [/impuesto|retencion|factor|cuota/, Calculator, "key"],
  [/regimen|\bramo\b|actividad empresarial/, Landmark, "info"],
  [/uuid|cfdi|factur|complemento|del sat|clave de (producto|unidad)|nota de credito|sin nota|acredita/, ReceiptText, "info"],

  // Fechas y horas
  [/nacimiento|aniversario/, Cake, "alert"],
  [/^comida|comedor|checa la comida/, Utensils, "good"],
  [/^entrada/, LogIn, "good"],
  [/^salida$|^salida (\+|±|antes|despues|del)/, LogOut, "alert"],
  [/\bbaja\b|\bfaltas?\b|vence|vencimiento|caduc|vida util/, CalendarX, "alert"],
  [/ingreso|\bregres|suspension|disfrute|vacaciones|vigen/, CalendarCheck, "good"],
  [/^horario|turno/, CalendarClock, "info"],
  [/\bhoras?\b|dobles|triples|duracion|minutos|\(min\)|recordar|plazo|tiempo de entrega/, Clock, "info"],
  [/dias|semana|\banos?\b|periodo|periodicidad|frecuencia|como se cortan/, CalendarDays, "info"],
  [/fecha|^dia|^del( – al)?$|^al$|festivo|desde|hasta|inicio(?!s)|^fin$|^primer|^ultimo|cuando|programado|planead|pagar el/, Calendar, "info"],
  [/credito|forma de pago|metodo|forma . cuenta|tipo de pago|condicion(es)? de pago/, CreditCard, "good"],

  // Transporte
  [/vehicul|placa|carta porte|cartas porte|sct|\(vin\)/, Car, "info"],
  [/chofer|licencia/, IdCard, "person"],
  [/remolque|envio|entrega|pedido minimo|embarcar|viaje|se surte$/, Truck, "info"],
  [/poliza|asegurad|garantia/, ShieldCheck, "good"],
  [/peso|capacidad|tonelada/, Weight, "neutral"],
  [/\(cm\)|volumen|\(puntos\)/, Ruler, "neutral"],

  // Personas
  [/hij[oa]s|familia/, Users, "person"],
  [/curp|\brfc\b|\bnss\b|id fiscal|numero de empleado/, IdCard, "person"],
  [/sexo/, VenusAndMars, "person"],
  [/sangre/, Droplet, "alert"],
  [/salud/, HeartPulse, "alert"],
  [/formacion|escuela/, GraduationCap, "info"],
  [/habilidades/, Sparkles, "key"],
  [/emergencia/, Heart, "alert"],
  [/visita|testigos|involucrados|contactos|asignar a|quien/, Users, "person"],
  [/lider|gerente|responsable|^cargo|comprador|vendedor/, UserRoundCog, "person"],
  [/atendio|recibio|recibe|surtio|capturo|determino|entregado|lo quita/, UserCheck, "good"],
  [/usuario/, CircleUserRound, "person"],
  [/cliente/, User, "person"],
  [/trabajador|empleado|persona/, UserRound, "person"],

  // Empresa y organización
  [/razon social|empresa|nombre comercial|propiedad|arrendador/, Building2, "person"],
  [/sucursal|matriz|que organiza/, Store, "alert"],
  [/departamento/, Building, "key"],
  [/puesto|funcion|contrato/, Briefcase, "neutral"],
  [/almacen|^origen|sale de|de donde|surte de/, Warehouse, "key"],
  [/proveedor|emisor/, Truck, "person"],

  // Productos y documentos
  [/codigo de barras|codigo de activacion|\bsku\b/, Barcode, "neutral"],
  [/producto|empaque|existencia/, Package, "key"],
  [/unidad|cantidad|copias|decimales/, Scale, "neutral"],
  [/serie|folio|clave|codigo|prefijo|referencia/, Hash, "key"],
  [/orden(es)? de compra|compra|venta/, ShoppingCart, "good"],
  [/^pedidos?$/, ClipboardList, "info"],
  [/reglamento|articulo|sancion|castigo|audiencia/, Gavel, "alert"],
  [/foto|imagen|imagenes/, Image, "info"],
  [/^color/, Palette, "key"],
  [/icono/, Shapes, "info"],
  [/marca|etiquetas|^nombre$/, Tag, "person"],
  [/modelo|categoria|^tipo|subtipo|configuracion/, Layers, "info"],
  [/^estado|estatus|resultado|como queda/, ListChecks, "good"],
  [/orden|prioridad/, ListOrdered, "neutral"],
  [/politica|\bmodo\b|formato|control|opcion|forma/, Settings2, "neutral"],
  [/modulos/, Boxes, "info"],
  [/avis/, Bell, "key"],
  [/comprobante/, Receipt, "info"],
  [/archivo|documento|xml|plantilla/, CloudUpload, "info"],
  [/motivo/, CircleHelp, "key"],
  [/mensaje|observaciones|comentarios/, MessageSquare, "info"],
  [/antecedentes|hechos|declaracion|manifest/, BookOpen, "info"],
  [/inspeccion/, Award, "good"],
  [/frecuen|repet/, Repeat, "info"],
  [/copia/, Copy, "neutral"],
  [/costo|gasto/, CircleDollarSign, "good"],
  [/^nombre|^apellido|^alias/, UserRound, "person"],
  [/direccion/, Pin, "alert"],
];

const clean = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[*:¿?]/g, "")
    .trim();

/** Etiqueta de un dato con su ícono. Sin regla propia lleva el de texto, para que todas queden alineadas. */
export default function IconLabel({ children }: { children: string }) {
  const text = clean(children);
  const [, icon, tone] = RULES.find(([pattern]) => pattern.test(text)) ?? [null, FileText, "neutral" as const];
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {createElement(icon, { className: `size-4 shrink-0 ${TONES[tone]}`, "aria-hidden": true })}
      <span className="min-w-0">{children}</span>
    </span>
  );
}
