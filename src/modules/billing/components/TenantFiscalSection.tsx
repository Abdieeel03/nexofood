"use client";

import React, { useEffect } from "react";
import { Icon } from "@/components/ui/Icon";
import {
  filterIntegerInput,
  handleNumericKeyDown,
  validatePeruRuc,
} from "@/lib/input-filters";
import { useRucLookup } from "../hooks/use-document-lookup";

interface TenantFiscalSectionProps {
  idPrefix: string;
  ruc: string;
  businessName: string;
  fiscalAddress: string;
  allowInvoice: boolean;
  onRucChange: (value: string) => void;
  onBusinessNameChange: (value: string) => void;
  onFiscalAddressChange: (value: string) => void;
  onAllowInvoiceChange: (value: boolean) => void;
}

export const TenantFiscalSection: React.FC<TenantFiscalSectionProps> = ({
  idPrefix,
  ruc,
  businessName,
  fiscalAddress,
  allowInvoice,
  onRucChange,
  onBusinessNameChange,
  onFiscalAddressChange,
  onAllowInvoiceChange,
}) => {
  const { isReady, data, isLoading, isFallback, errorMessage } = useRucLookup(ruc);

  useEffect(() => {
    if (!ruc.trim()) {
      if (businessName) onBusinessNameChange("");
      if (fiscalAddress) onFiscalAddressChange("");
      return;
    }
    if (data && !data.unavailable) {
      if (data.businessName && data.businessName !== businessName) {
        onBusinessNameChange(data.businessName);
      }
      const nextAddress = data.fiscalAddress ?? "";
      if (nextAddress !== fiscalAddress) {
        onFiscalAddressChange(nextAddress);
      }
    }
  }, [ruc, data, businessName, fiscalAddress, onBusinessNameChange, onFiscalAddressChange]);

  const trimmedRuc = ruc.trim();
  const rucCheck = trimmedRuc.length > 0 ? validatePeruRuc(trimmedRuc) : null;
  const startsWith10Or20 = /^(10|20)/.test(trimmedRuc);
  const isValidFormat = Boolean(rucCheck?.isValid && startsWith10Or20);
  const lockBusinessName = Boolean(data && !data.unavailable && data.businessName);
  const lockFiscalAddress = Boolean(data && !data.unavailable && data.fiscalAddress);

  return (
    <div className="space-y-4 rounded-2xl border border-outline-variant/60 bg-surface-container-low/50 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-on-surface flex items-center gap-2">
            <Icon name="receipt_long" size={18} className="text-primary" />
            <span>Datos fiscales y comprobantes (Opcional)</span>
          </h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Si no registras RUC, tu tienda emitirá solo Notas de Pedido internas. Al agregar tu RUC 10 o 20, tus clientes podrán solicitar Boleta o Factura en ticket PDF.
          </p>
        </div>
        {trimmedRuc.length === 0 && (
          <span className="inline-flex items-center rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">
            Nivel 0 · Solo Nota de Pedido
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-ruc`}
            className="block text-sm font-semibold text-on-surface mb-1"
          >
            RUC del negocio{" "}
            <span className="font-normal text-on-surface-variant">
              (10 o 20, opcional)
            </span>
          </label>
          <div className="relative">
            <input
              id={`${idPrefix}-ruc`}
              type="text"
              inputMode="numeric"
              maxLength={11}
              value={ruc}
              onKeyDown={(e) => handleNumericKeyDown(e)}
              onChange={(e) => {
                const next = filterIntegerInput(e.target.value, { maxLength: 11 });
                onRucChange(next);
                if (!next) {
                  onBusinessNameChange("");
                  onFiscalAddressChange("");
                }
              }}
              placeholder="20100047218"
              className="w-full rounded-xl border border-outline-variant bg-surface-card px-3.5 py-2.5 pr-10 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none tabular-nums"
            />
            {isLoading && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-primary">
                <Icon name="sync" size={16} className="animate-spin" />
              </span>
            )}
          </div>

          {trimmedRuc.length > 0 && (
            <div className="mt-1.5 space-y-1">
              {!isValidFormat ? (
                <p className="flex items-center gap-1 text-xs font-semibold text-error">
                  <Icon name="error" size={14} />
                  <span>
                    {!startsWith10Or20 && trimmedRuc.length >= 2
                      ? "El RUC debe empezar con 10 o 20"
                      : trimmedRuc.length < 11
                        ? `Faltan ${11 - trimmedRuc.length} dígitos (${trimmedRuc.length}/11)`
                        : rucCheck?.reason}
                  </span>
                </p>
              ) : errorMessage ? (
                <p className="flex items-center gap-1 text-xs font-semibold text-error">
                  <Icon name="error" size={14} />
                  <span>{errorMessage}</span>
                </p>
              ) : isFallback ? (
                <p className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <Icon name="warning" size={14} />
                  <span>No pudimos consultar SUNAT ahora. Puedes ingresar los datos manualmente.</span>
                </p>
              ) : data ? (
                <p
                  className={`flex items-center gap-1 text-xs font-semibold ${
                    data.activeAndHabido ? "text-primary" : "text-error"
                  }`}
                >
                  <Icon
                    name={data.activeAndHabido ? "check_circle" : "error"}
                    size={14}
                  />
                  <span>
                    {data.activeAndHabido
                      ? `SUNAT: ${data.status ?? "ACTIVO"} · ${data.condition ?? "HABIDO"}`
                      : `RUC no habilitado (${data.status ?? "-"} / ${data.condition ?? "-"})`}
                  </span>
                </p>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex items-end">
          {isReady && (
            <label className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-card px-3.5 py-2.5 w-full cursor-pointer">
              <input
                type="checkbox"
                checked={allowInvoice}
                onChange={(e) => onAllowInvoiceChange(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              <div>
                <span className="block text-xs font-bold text-on-surface">
                  Permitir emitir Facturas
                </span>
                <span className="block text-[11px] text-on-surface-variant">
                  Desactívalo si estás en Nuevo RUS (solo Boletas).
                </span>
              </div>
            </label>
          )}
        </div>
      </div>

      {trimmedRuc.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor={`${idPrefix}-business-name`}
              className="flex items-center gap-1.5 text-xs font-semibold text-on-surface mb-1"
            >
              <span>Razón social</span>
              {lockBusinessName && (
                <Icon name="lock" size={12} className="text-on-surface-variant" />
              )}
            </label>
            <input
              id={`${idPrefix}-business-name`}
              type="text"
              value={businessName}
              readOnly={lockBusinessName}
              onChange={(e) => onBusinessNameChange(e.target.value)}
              placeholder={
                isLoading
                  ? "Consultando SUNAT..."
                  : isFallback
                    ? "Ingresa la razón social"
                    : "Se completará automáticamente"
              }
              className={`w-full rounded-xl border border-outline-variant px-3.5 py-2 text-sm text-on-surface focus:outline-none ${
                lockBusinessName
                  ? "bg-surface-container-high/70 text-on-surface-variant cursor-not-allowed"
                  : "bg-surface-card focus:border-primary"
              }`}
            />
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-fiscal-address`}
              className="flex items-center gap-1.5 text-xs font-semibold text-on-surface mb-1"
            >
              <span>Dirección fiscal</span>
              {lockFiscalAddress && (
                <Icon name="lock" size={12} className="text-on-surface-variant" />
              )}
            </label>
            <input
              id={`${idPrefix}-fiscal-address`}
              type="text"
              value={fiscalAddress}
              readOnly={lockFiscalAddress}
              onChange={(e) => onFiscalAddressChange(e.target.value)}
              placeholder={
                isLoading
                  ? "Consultando SUNAT..."
                  : trimmedRuc.startsWith("10") && data && !data.fiscalAddress
                    ? "No registrada en SUNAT (opcional)"
                    : isFallback
                      ? "Ingresa la dirección fiscal"
                      : "Se completará automáticamente"
              }
              className={`w-full rounded-xl border border-outline-variant px-3.5 py-2 text-sm text-on-surface focus:outline-none ${
                lockFiscalAddress
                  ? "bg-surface-container-high/70 text-on-surface-variant cursor-not-allowed"
                  : "bg-surface-card focus:border-primary"
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
