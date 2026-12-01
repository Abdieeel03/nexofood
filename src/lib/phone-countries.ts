export interface PhoneCountry {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
}

export const PHONE_COUNTRIES: PhoneCountry[] = [
  { code: "PE", name: "Perú", dialCode: "+51", flag: "🇵🇪" },
  { code: "AR", name: "Argentina", dialCode: "+54", flag: "🇦🇷" },
  { code: "BO", name: "Bolivia", dialCode: "+591", flag: "🇧🇴" },
  { code: "BR", name: "Brasil", dialCode: "+55", flag: "🇧🇷" },
  { code: "CL", name: "Chile", dialCode: "+56", flag: "🇨🇱" },
  { code: "CO", name: "Colombia", dialCode: "+57", flag: "🇨🇴" },
  { code: "EC", name: "Ecuador", dialCode: "+593", flag: "🇪🇨" },
  { code: "ES", name: "España", dialCode: "+34", flag: "🇪🇸" },
  { code: "MX", name: "México", dialCode: "+52", flag: "🇲🇽" },
  { code: "PY", name: "Paraguay", dialCode: "+595", flag: "🇵🇾" },
  { code: "UY", name: "Uruguay", dialCode: "+598", flag: "🇺🇾" },
  { code: "VE", name: "Venezuela", dialCode: "+58", flag: "🇻🇪" },
  { code: "US", name: "Estados Unidos", dialCode: "+1", flag: "🇺🇸" },
  { code: "CA", name: "Canadá", dialCode: "+1", flag: "🇨🇦" },
];

export const DEFAULT_PHONE_COUNTRY: PhoneCountry = PHONE_COUNTRIES[0];

/**
 * Parsea un número telefónico entrante (e.g. "+51987654321" o "987654321").
 * Retorna el país detectado, el prefijo internacional y los dígitos locales limpios.
 */
export function parsePhoneNumber(value?: string | null): {
  country: PhoneCountry;
  dialCode: string;
  digits: string;
} {
  if (!value || typeof value !== "string") {
    return {
      country: DEFAULT_PHONE_COUNTRY,
      dialCode: DEFAULT_PHONE_COUNTRY.dialCode,
      digits: "",
    };
  }

  const trimmed = value.trim();
  if (trimmed.startsWith("+")) {
    // Ordenar de mayor a menor longitud de dialCode para evitar colisiones (e.g. +591 antes de +5)
    const sorted = [...PHONE_COUNTRIES].sort(
      (a, b) => b.dialCode.length - a.dialCode.length
    );
    for (const c of sorted) {
      if (trimmed.startsWith(c.dialCode)) {
        const rawDigits = trimmed.slice(c.dialCode.length).replace(/\D/g, "");
        return {
          country: c,
          dialCode: c.dialCode,
          digits: rawDigits,
        };
      }
    }
  }

  // Si no coincide con prefijo o no empieza con +, limpiamos dígitos y usamos el país por defecto (PE)
  const fallbackDigits = trimmed.replace(/\D/g, "");
  return {
    country: DEFAULT_PHONE_COUNTRY,
    dialCode: DEFAULT_PHONE_COUNTRY.dialCode,
    digits: fallbackDigits,
  };
}

/**
 * Emite el valor final formateado:
 * Si los dígitos están vacíos, retorna "" para que campos opcionales permanezcan válidos.
 * De lo contrario retorna `{dialCode}{digits}`.
 */
export function formatPhoneNumber(dialCode: string, digits: string): string {
  const cleanDigits = digits.replace(/\D/g, "");
  if (!cleanDigits) return "";
  const prefix = dialCode.startsWith("+") ? dialCode : `+${dialCode}`;
  return `${prefix}${cleanDigits}`;
}
