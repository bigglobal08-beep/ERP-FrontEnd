// Avisos del tablero: lo que muestran los checadores (tablets) mientras esperan una checada. Misma forma que
// ICheckerNotice del back. El estado lo calcula el back por fechas.
import { formatTimeIn, todayIn } from "./attendance";

export type CheckerNoticeStatus = "live" | "scheduled" | "expired" | "paused";

export interface ICheckerNotice {
  id: string;
  title: string;
  text: string;
  // URL firmada (1 h)
  imageUrl: string | null;
  image: { contentType: string; size: number; updatedAt: string } | null;
  // true = en todos los checadores (también en los que se den de alta después)
  allCheckers: boolean;
  checkers: { id: string; name: string }[];
  // ISO; null = desde que se publica / sin fin
  startsAt: string | null;
  endsAt: string | null;
  // false = pausado
  active: boolean;
  status: CheckerNoticeStatus;
  createdAt: string;
  updatedAt: string;
}

/** Body de POST y PATCH (en PATCH solo lo que cambia). checkerIds [] = todos. */
export interface CheckerNoticeInput {
  title: string;
  text: string;
  checkerIds: string[];
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
}

/** dataExtra.summary: cuántos hay de cada estado (con checkerId y search, sin status). */
export type ICheckerNoticesSummary = Record<CheckerNoticeStatus, number>;

/** Lo que recibe la tablet (GET /tenant/checker/notices), en orden del carrusel. */
export interface ICheckerNoticeSlide {
  id: string;
  title: string;
  text: string;
  imageUrl: string | null;
}

export const CHECKER_NOTICES_PERMISSION = "admin-employees-checker-notices";

export const CHECKER_NOTICE_STATUSES: CheckerNoticeStatus[] = ["live", "scheduled", "paused", "expired"];

// Verde mostrándose, azul programado, gris pausado, gris claro terminado
export const CHECKER_NOTICE_STATUS: Record<CheckerNoticeStatus, { tab: string; label: string; badge: string }> = {
  live: { tab: "Mostrándose", label: "Mostrándose", badge: "badge-success" },
  scheduled: { tab: "Programados", label: "Programado", badge: "badge-info" },
  paused: { tab: "Pausados", label: "Pausado", badge: "badge-neutral" },
  expired: { tab: "Terminados", label: "Terminado", badge: "badge-ghost" },
};

// Mismos topes que el back (imágenes de productos)
export const NOTICE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const NOTICE_IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp";
export const MAX_NOTICE_IMAGE_BYTES = 2 * 1024 * 1024;
export const NOTICE_TITLE_MAX = 80;
export const NOTICE_TEXT_MAX = 500;

/** Fecha (AAAA-MM-DD) y hora (HH:mm) de un instante en la zona dada, para los campos del formulario. */
export const datePartsIn = (value: string, timeZone: string) => ({
  date: todayIn(timeZone, new Date(value)),
  time: formatTimeIn(value, timeZone),
});

/** "Del 10/12 08:00 al 20/12 00:00", "Desde el 10/12 08:00 · Sin fecha de fin", "Hasta el 20/12 00:00" o "Sin fecha de fin". */
export function noticeDatesText(notice: Pick<ICheckerNotice, "startsAt" | "endsAt">, timeZone: string): string {
  const format = (value: string) => {
    const { date, time } = datePartsIn(value, timeZone);
    return `${date.slice(8, 10)}/${date.slice(5, 7)} ${time}`;
  };
  if (notice.startsAt && notice.endsAt) return `Del ${format(notice.startsAt)} al ${format(notice.endsAt)}`;
  if (notice.startsAt) return `Desde el ${format(notice.startsAt)} · Sin fecha de fin`;
  if (notice.endsAt) return `Hasta el ${format(notice.endsAt)}`;
  return "Sin fecha de fin";
}
