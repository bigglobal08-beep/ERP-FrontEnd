"use client";

import { useSyncExternalStore } from "react";
import { formatDateTimeIn, relativeTime } from "@/lib/adminEmployees/attendance";

// Minuto actual: cambia una vez por minuto para que "hace 3 min" se mantenga al día
const subscribe = (onChange: () => void) => {
  const timer = window.setInterval(onChange, 30000);
  return () => window.clearInterval(timer);
};
const currentMinute = () => Math.floor(Date.now() / 60000);

/**
 * "hace 3 min". En el servidor (y al hidratar) muestra la fecha y hora, que no depende del reloj: así el HTML del
 * servidor y el del navegador coinciden.
 */
export default function RelativeTime({ value, timeZone }: { value: string; timeZone: string }) {
  const minute = useSyncExternalStore(subscribe, currentMinute, () => null);
  const absolute = formatDateTimeIn(value, timeZone);
  return (
    <time dateTime={value} title={absolute}>
      {minute === null ? absolute : relativeTime(value, minute * 60000)}
    </time>
  );
}
