const penFormatter = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
  timeStyle: "short",
});

const dateFormatter = new Intl.DateTimeFormat("es-PE", {
  dateStyle: "medium",
});

/**
 * Formatea montos monetarios en Soles peruanos (`S/ 0.00`).
 */
export function formatCurrencyPEN(
  amount: number | string | null | undefined
): string {
  const numeric =
    typeof amount === "string" ? Number.parseFloat(amount) : (amount ?? 0);

  if (typeof numeric !== "number" || !Number.isFinite(numeric)) {
    return penFormatter.format(0).replace(/\u00a0/g, " ");
  }

  return penFormatter.format(numeric).replace(/\u00a0/g, " ");
}

/**
 * Formatea una fecha ISO 8601 con fecha y hora en locale `es-PE`.
 */
export function formatDateTime(
  value: string | Date | null | undefined
): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

/**
 * Formatea una fecha ISO 8601 (solo fecha) en locale `es-PE`.
 * Para cadenas `YYYY-MM-DD`, construye la fecha en zona horaria local para evitar
 * desplazamientos de un día hacia atrás al interpretarse como medianoche UTC.
 */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  if (typeof value === "string") {
    const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (isoDateMatch) {
      const year = Number(isoDateMatch[1]);
      const monthIndex = Number(isoDateMatch[2]) - 1;
      const day = Number(isoDateMatch[3]);
      return dateFormatter.format(new Date(year, monthIndex, day));
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

/**
 * Obtiene hasta 2 iniciales a partir de un nombre completo.
 */
export function getInitials(name: string | null | undefined): string {
  if (!name) return "NF";
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "NF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Convierte un nombre comercial en un slug URL-safe compatible con `^[a-z0-9-]+$`.
 */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

/**
 * Formatea un `LocalTime` (`HH:mm:ss` o `HH:mm`) como `HH:mm` para UI e `<input type="time">`.
 */
export function formatLocalTime(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[1]}:${match[2]}`;
}

/**
 * Normaliza un valor de `<input type="time">` (`HH:mm` o `HH:mm:ss`) a `HH:mm:ss` para la API.
 */
export function toApiLocalTime(
  value: string | null | undefined
): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(trimmed)) {
    return trimmed;
  }
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

/**
 * Formatea un rango horario de apertura y cierre (ej. `"09:00 – 23:00"` o `"24 horas"`).
 */
export function formatScheduleRange(
  openingTime: string | null | undefined,
  closingTime: string | null | undefined
): string | null {
  const open = formatLocalTime(openingTime);
  const close = formatLocalTime(closingTime);
  if (!open || !close) return null;
  if (open === close) return `24 horas (${open})`;
  return `${open} – ${close}`;
}
