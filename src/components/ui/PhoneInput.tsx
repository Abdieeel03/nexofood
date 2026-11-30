"use client";

import React, {
  forwardRef,
  useEffect,
  useId,
  useState,
} from "react";
import { Icon } from "./Icon";
import { handleNumericKeyDown } from "@/lib/input-filters";
import {
  DEFAULT_PHONE_COUNTRY,
  PHONE_COUNTRIES,
  formatPhoneNumber,
  parsePhoneNumber,
} from "@/lib/phone-countries";

export interface PhoneInputProps {
  id?: string;
  name?: string;
  label?: React.ReactNode;
  value?: string | null;
  onChange?: (value: string) => void;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  placeholder?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  containerClassName?: string;
  autoComplete?: string;
  enterKeyHint?:
    | "enter"
    | "done"
    | "go"
    | "next"
    | "previous"
    | "search"
    | "send";
  "aria-describedby"?: string;
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  (
    {
      id,
      name,
      label,
      value = "",
      onChange,
      onBlur,
      onKeyDown,
      placeholder = "999888777",
      error,
      required = false,
      disabled = false,
      className,
      containerClassName = "",
      autoComplete = "tel-national",
      enterKeyHint = "next",
      "aria-describedby": ariaDescribedby,
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;

    const initialParsed = parsePhoneNumber(value);
    const [selectedCountryCode, setSelectedCountryCode] = useState<string>(
      initialParsed.country.code
    );
    const [digits, setDigits] = useState<string>(initialParsed.digits);

    // Sincronizar cuando cambia `value` desde el exterior (ej. reset o carga inicial)
    useEffect(() => {
      const parsed = parsePhoneNumber(value);
      if (value && value.trim().length > 0) {
        if (parsed.country.code !== selectedCountryCode) {
          setSelectedCountryCode(parsed.country.code);
        }
        if (parsed.digits !== digits) {
          setDigits(parsed.digits);
        }
      } else if (!value) {
        if (digits !== "") {
          setDigits("");
        }
      }
    }, [value, digits, selectedCountryCode]);

    const getSelectedCountry = () =>
      PHONE_COUNTRIES.find((c) => c.code === selectedCountryCode) ||
      DEFAULT_PHONE_COUNTRY;

    const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
      const newCode = e.target.value;
      setSelectedCountryCode(newCode);
      const found =
        PHONE_COUNTRIES.find((c) => c.code === newCode) || DEFAULT_PHONE_COUNTRY;
      onChange?.(formatPhoneNumber(found.dialCode, digits));
    };

    const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      if (raw.startsWith("+")) {
        const parsed = parsePhoneNumber(raw);
        setSelectedCountryCode(parsed.country.code);
        const cleanDigits = parsed.digits.slice(0, 15);
        setDigits(cleanDigits);
        onChange?.(formatPhoneNumber(parsed.dialCode, cleanDigits));
        return;
      }

      const cleanDigits = raw.replace(/\D/g, "").slice(0, 15);
      setDigits(cleanDigits);
      const country = getSelectedCountry();
      onChange?.(formatPhoneNumber(country.dialCode, cleanDigits));
    };

    const handleKeyDownInternal = (
      e: React.KeyboardEvent<HTMLInputElement>
    ) => {
      handleNumericKeyDown(e);
      onKeyDown?.(e);
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
      const pasted = e.clipboardData.getData("text");
      if (!pasted) return;

      if (pasted.trim().startsWith("+")) {
        e.preventDefault();
        const parsed = parsePhoneNumber(pasted);
        setSelectedCountryCode(parsed.country.code);
        const cleanDigits = parsed.digits.slice(0, 15);
        setDigits(cleanDigits);
        onChange?.(formatPhoneNumber(parsed.dialCode, cleanDigits));
        return;
      }

      const onlyDigits = pasted.replace(/\D/g, "");
      if (onlyDigits !== pasted) {
        e.preventDefault();
        const input = e.currentTarget;
        const start = input.selectionStart ?? 0;
        const end = input.selectionEnd ?? 0;
        const currentVal = input.value;
        const nextVal = (
          currentVal.slice(0, start) +
          onlyDigits +
          currentVal.slice(end)
        )
          .replace(/\D/g, "")
          .slice(0, 15);
        setDigits(nextVal);
        const country = getSelectedCountry();
        onChange?.(formatPhoneNumber(country.dialCode, nextVal));
      }
    };

    const describedBy = [
      error ? `${inputId}-error` : undefined,
      ariaDescribedby,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div className={`w-full ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-semibold text-on-surface mb-1.5"
          >
            {label}
            {required && (
              <span aria-hidden="true" className="text-error ml-1">
                *
              </span>
            )}
          </label>
        )}

        <div
          className={`
            group flex items-stretch w-full min-h-[46px] rounded-xl border transition-colors
            ${
              error
                ? "border-error bg-error-container/20"
                : "border-outline-variant bg-surface-container-low/50 focus-within:border-primary focus-within:bg-surface-card"
            }
            ${disabled ? "opacity-60 cursor-not-allowed" : ""}
            ${className ?? ""}
          `}
        >
          {/* Selector de prefijo de país */}
          <div className="relative flex items-center shrink-0 border-r border-outline-variant/60">
            <select
              id={`${inputId}-country`}
              aria-label="Código de país"
              value={selectedCountryCode}
              disabled={disabled}
              onChange={handleCountryChange}
              className="h-full bg-transparent pl-3 pr-7 py-2 text-sm font-medium text-on-surface focus:outline-none cursor-pointer appearance-none rounded-l-xl max-w-[135px] sm:max-w-[150px] truncate"
            >
              {PHONE_COUNTRIES.map((c) => (
                <option
                  key={c.code}
                  value={c.code}
                  className="bg-surface-card text-on-surface"
                >
                  {c.flag} {c.dialCode} · {c.name}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-on-surface-variant flex items-center">
              <Icon name="arrow_drop_down" size={18} />
            </span>
          </div>

          {/* Input de dígitos de teléfono */}
          <input
            ref={ref}
            id={inputId}
            name={name}
            type="tel"
            inputMode="numeric"
            autoComplete={autoComplete}
            enterKeyHint={enterKeyHint}
            placeholder={placeholder}
            value={digits}
            disabled={disabled}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy || undefined}
            onChange={handleNumberChange}
            onKeyDown={handleKeyDownInternal}
            onPaste={handlePaste}
            onBlur={onBlur}
            className="w-full bg-transparent px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none rounded-r-xl"
          />
        </div>

        {error && (
          <p
            id={`${inputId}-error`}
            className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-error"
            role="alert"
          >
            <Icon name="error" size={14} />
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  }
);

PhoneInput.displayName = "PhoneInput";
