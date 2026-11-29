const MONTH_NAMES_SHORT = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
] as const;

const MONTH_NAMES_FULL = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

export interface DateRangeDescriptor {
  key: string;
  label: string;
  shortLabel: string;
  fromDate: string;
  toDate: string;
}

/**
 * Convierte un objeto Date local a `YYYY-MM-DD` sin desplazamiento por zona horaria UTC.
 */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Rango del mes calendario en curso (del 1° del mes hasta hoy).
 */
export function getCurrentMonthRange(referenceDate = new Date()): {
  fromDate: string;
  toDate: string;
} {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  return {
    fromDate: toIsoDate(new Date(year, month, 1)),
    toDate: toIsoDate(referenceDate),
  };
}

/**
 * Rango completo de un mes específico (`monthIndex0` de 0 a 11).
 */
export function getMonthRange(
  year: number,
  monthIndex0: number
): DateRangeDescriptor {
  const firstDay = new Date(year, monthIndex0, 1);
  const lastDay = new Date(year, monthIndex0 + 1, 0);
  const shortMonth = MONTH_NAMES_SHORT[monthIndex0] ?? "";
  const fullMonth = MONTH_NAMES_FULL[monthIndex0] ?? "";

  return {
    key: `${year}-${String(monthIndex0 + 1).padStart(2, "0")}`,
    label: `${fullMonth} ${year}`,
    shortLabel: shortMonth,
    fromDate: toIsoDate(firstDay),
    toDate: toIsoDate(lastDay),
  };
}

/**
 * Devuelve los 12 meses calendario de un año en orden cronológico.
 */
export function getYearMonthsRanges(year: number): DateRangeDescriptor[] {
  return Array.from({ length: 12 }, (_, idx) => getMonthRange(year, idx));
}

/**
 * Devuelve los últimos `count` meses en orden cronológico (el último corresponde al mes de `referenceDate`).
 */
export function getLastNMonthsRanges(
  count: number,
  referenceDate = new Date()
): DateRangeDescriptor[] {
  const result: DateRangeDescriptor[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() - offset,
      1
    );
    result.push(getMonthRange(d.getFullYear(), d.getMonth()));
  }
  return result;
}

/**
 * Rango completo de un año calendario (`YYYY-01-01` a `YYYY-12-31`).
 */
export function getYearRange(year: number): DateRangeDescriptor {
  return {
    key: String(year),
    label: `Año ${year}`,
    shortLabel: String(year),
    fromDate: `${year}-01-01`,
    toDate: `${year}-12-31`,
  };
}

/**
 * Calcula los rangos predefinidos para comparación Periodo A vs Periodo B.
 */
export function getPresetComparisonRanges(
  preset: "this_month_vs_prev" | "this_year_vs_prev" | "last_30_vs_prev_30",
  referenceDate = new Date()
): {
  periodA: { fromDate: string; toDate: string; label: string };
  periodB: { fromDate: string; toDate: string; label: string };
} {
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();

  if (preset === "this_month_vs_prev") {
    const current = getCurrentMonthRange(referenceDate);
    const prevFirst = new Date(year, month - 1, 1);
    const prevLast = new Date(year, month, 0);
    return {
      periodA: {
        fromDate: current.fromDate,
        toDate: current.toDate,
        label: `${MONTH_NAMES_FULL[month]} ${year}`,
      },
      periodB: {
        fromDate: toIsoDate(prevFirst),
        toDate: toIsoDate(prevLast),
        label: `${MONTH_NAMES_FULL[prevFirst.getMonth()]} ${prevFirst.getFullYear()}`,
      },
    };
  }

  if (preset === "this_year_vs_prev") {
    return {
      periodA: {
        fromDate: `${year}-01-01`,
        toDate: toIsoDate(referenceDate),
        label: `Año ${year} (a la fecha)`,
      },
      periodB: {
        fromDate: `${year - 1}-01-01`,
        toDate: `${year - 1}-12-31`,
        label: `Año ${year - 1}`,
      },
    };
  }

  const endA = new Date(referenceDate);
  const startA = new Date(referenceDate);
  startA.setDate(startA.getDate() - 29);

  const endB = new Date(startA);
  endB.setDate(endB.getDate() - 1);
  const startB = new Date(endB);
  startB.setDate(startB.getDate() - 29);

  return {
    periodA: {
      fromDate: toIsoDate(startA),
      toDate: toIsoDate(endA),
      label: "Últimos 30 días",
    },
    periodB: {
      fromDate: toIsoDate(startB),
      toDate: toIsoDate(endB),
      label: "30 días previos",
    },
  };
}

/**
 * Calcula la variación porcentual entre un periodo actual y uno de referencia.
 * Devuelve `null` cuando la base es 0 y el actual es distinto de 0.
 */
export function calculateDeltaPercent(
  current: number,
  previous: number
): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

/**
 * Formatea un porcentaje en formato `es-PE` (ej. `24.5%`).
 */
export function formatPercent(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "0.0%";
  }
  return `${value.toFixed(decimals)}%`;
}
