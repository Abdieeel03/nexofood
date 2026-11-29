"use client";

import React, { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Icon } from "@/components/ui/Icon";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { STOREFRONT_STYLE_META } from "@/schemas/analytics.schema";
import type { StorefrontStyle } from "@/schemas/common.schema";
import {
  tenantResponseSchema,
  tenantStyleUpdateRequestSchema,
  type TenantResponse,
} from "@/schemas/tenant.schema";

const STYLE_ORDER: StorefrontStyle[] = [
  "MODERN",
  "MINIMALIST",
  "ENTERPRISE",
  "CLASSIC",
];

const STYLE_BADGE_TEXT: Record<StorefrontStyle, string> = {
  MODERN: "Por defecto",
  MINIMALIST: "Editorial",
  ENTERPRISE: "Ejecutivo suave",
  CLASSIC: "Tradicional",
};

export interface StoreStyleSelectorProps {
  value?: StorefrontStyle;
  onChange?: (style: StorefrontStyle) => void;
  tenantId?: string;
  currentStyle?: StorefrontStyle;
  slug?: string | null;
  disabled?: boolean;
  compact?: boolean;
  onStyleSaved?: (updated: TenantResponse) => void;
  className?: string;
}

function StylePreviewArtwork({
  style,
  selected,
}: {
  style: StorefrontStyle;
  selected: boolean;
}) {
  const accentBg = selected ? "bg-primary" : "bg-primary/70";
  const subtleBg = selected ? "bg-mint-subtle" : "bg-surface-container";

  if (style === "MODERN") {
    return (
      <div
        aria-hidden="true"
        className="h-24 w-full rounded-xl border border-outline-variant/60 bg-surface-base p-2 flex flex-col gap-1.5 overflow-hidden"
      >
        <div className="grid grid-cols-3 gap-1.5 h-9">
          <div className={`col-span-2 rounded-lg ${accentBg} p-1.5 flex flex-col justify-end`}>
            <div className="h-1.5 w-12 rounded bg-white/90" />
            <div className="mt-1 h-1 w-8 rounded bg-white/60" />
          </div>
          <div className="rounded-lg bg-secondary-container/85 p-1.5 flex flex-col justify-between">
            <div className="h-2 w-2 rounded-full bg-white/90 self-end" />
            <div className="h-1.5 w-6 rounded bg-white/85" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          <div className={`rounded-lg ${subtleBg} p-1.5 flex items-center gap-1.5`}>
            <div className="h-6 w-6 rounded-md bg-surface-card border border-outline-variant/50 shrink-0" />
            <div className="space-y-1 flex-1">
              <div className="h-1.5 w-full rounded bg-on-surface/20" />
              <div className="h-1.5 w-2/3 rounded bg-primary/45" />
            </div>
          </div>
          <div className={`rounded-lg ${subtleBg} p-1.5 flex items-center gap-1.5`}>
            <div className="h-6 w-6 rounded-md bg-surface-card border border-outline-variant/50 shrink-0" />
            <div className="space-y-1 flex-1">
              <div className="h-1.5 w-full rounded bg-on-surface/20" />
              <div className="h-1.5 w-2/3 rounded bg-primary/45" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (style === "MINIMALIST") {
    return (
      <div
        aria-hidden="true"
        className="h-24 w-full rounded-xl border border-outline-variant/60 bg-surface-card p-2.5 flex flex-col justify-between overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-outline-variant/50 pb-1.5">
          <div className="h-2 w-16 rounded-sm bg-on-surface/75" />
          <div className="h-1.5 w-6 rounded-sm bg-on-surface/25" />
        </div>
        <div className="space-y-1.5">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-2 border-b border-outline-variant/30 pb-1 last:border-b-0 last:pb-0"
            >
              <div className="flex items-center gap-1.5 flex-1">
                <div className="h-1.5 w-14 rounded-sm bg-on-surface/40" />
                <div className="h-1 w-8 rounded-sm bg-on-surface/15" />
              </div>
              <div className={`h-1.5 w-6 rounded-sm ${accentBg}`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (style === "ENTERPRISE") {
    return (
      <div
        aria-hidden="true"
        className="h-24 w-full rounded-xl border border-outline-variant/60 bg-surface-container-low p-1.5 grid grid-cols-12 gap-1.5 overflow-hidden"
      >
        <div className="col-span-3 rounded-lg bg-surface-card border border-outline-variant/50 p-1 flex flex-col gap-1">
          <div className={`h-2 w-full rounded-sm ${accentBg}`} />
          <div className="h-1.5 w-4/5 rounded-sm bg-on-surface/20" />
          <div className="h-1.5 w-3/4 rounded-sm bg-on-surface/15" />
          <div className="h-1.5 w-4/5 rounded-sm bg-on-surface/15" />
        </div>
        <div className="col-span-5 grid grid-cols-2 gap-1">
          {[0, 1, 2, 3].map((cell) => (
            <div
              key={cell}
              className="rounded-md bg-surface-card border border-outline-variant/50 p-1 flex flex-col justify-between"
            >
              <div className="h-3.5 w-full rounded-sm bg-surface-container" />
              <div className="h-1 w-4/5 rounded-sm bg-on-surface/25" />
            </div>
          ))}
        </div>
        <div className="col-span-4 rounded-lg bg-surface-card border border-outline-variant/60 p-1.5 flex flex-col justify-between">
          <div className="space-y-1">
            <div className="h-1.5 w-10 rounded-sm bg-on-surface/40" />
            <div className="h-1 w-full rounded-sm bg-on-surface/15" />
            <div className="h-1 w-4/5 rounded-sm bg-on-surface/15" />
          </div>
          <div className={`h-3 w-full rounded ${accentBg}`} />
        </div>
      </div>
    );
  }

  // CLASSIC
  return (
    <div
      aria-hidden="true"
      className="h-24 w-full rounded-xl border border-[#d8cfc2] bg-[#fdfaf5] p-2.5 flex flex-col justify-between overflow-hidden"
    >
      <div className="flex flex-col items-center gap-1 border-b border-[#e4dacb] pb-1.5">
        <div className="h-2 w-16 rounded-sm bg-[#3b2f26]/80" />
        <div className="h-0.5 w-10 rounded bg-[#9a7b56]" />
      </div>
      <div className="space-y-1.5">
        {[0, 1, 2].map((line) => (
          <div key={line} className="flex items-center gap-1.5">
            <div className="h-1.5 w-12 rounded-sm bg-[#3b2f26]/60 shrink-0" />
            <div className="flex-1 border-b border-dotted border-[#a69580]" />
            <div className="h-1.5 w-6 rounded-sm bg-[#7c2d12]/75 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function StoreStyleSelector({
  value,
  onChange,
  tenantId,
  currentStyle,
  slug,
  disabled = false,
  compact = false,
  onStyleSaved,
  className = "",
}: StoreStyleSelectorProps) {
  const groupId = useId();
  const { setActiveTenant, refreshTenant } = useSessionTenant();
  const [optimisticStyle, setOptimisticStyle] = useState<StorefrontStyle | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isControlledMode = typeof onChange === "function" && !tenantId;
  const effectiveSelected: StorefrontStyle =
    value ?? optimisticStyle ?? currentStyle ?? "MODERN";

  const styleMutation = useMutation({
    mutationFn: async (nextStyle: StorefrontStyle) => {
      if (!tenantId) {
        throw new Error("No hay restaurante activo para actualizar el estilo.");
      }
      const payload = tenantStyleUpdateRequestSchema.parse({
        storefrontStyle: nextStyle,
      });
      return apiClient.patch<TenantResponse>(
        `/tenants/${encodeURIComponent(tenantId)}/style`,
        payload,
        { schema: tenantResponseSchema }
      );
    },
    onSuccess: async (updated) => {
      setOptimisticStyle(updated.storefrontStyle);
      setActiveTenant(updated);
      await refreshTenant();
      onStyleSaved?.(updated);
      setStatusMessage({
        type: "success",
        text: `Estilo «${STOREFRONT_STYLE_META[updated.storefrontStyle].label}» guardado para tu tienda.`,
      });
    },
    onError: (err) => {
      setOptimisticStyle(null);
      setStatusMessage({
        type: "error",
        text: getApiErrorMessage(
          err,
          "No se pudo guardar el estilo del storefront."
        ),
      });
    },
  });

  const handleSelectStyle = (nextStyle: StorefrontStyle) => {
    if (disabled || styleMutation.isPending) return;
    setStatusMessage(null);

    if (onChange) {
      onChange(nextStyle);
    }

    if (tenantId && !isControlledMode) {
      if (nextStyle === effectiveSelected && currentStyle === nextStyle) {
        return;
      }
      setOptimisticStyle(nextStyle);
      styleMutation.mutate(nextStyle);
    }
  };

  const normalizedSlug = slug?.trim() || "";

  return (
    <div className={`space-y-3 ${className}`}>
      <fieldset
        disabled={disabled || styleMutation.isPending}
        className="space-y-3"
      >
        <legend className="sr-only">
          Selecciona el estilo visual de tu storefront
        </legend>

        <div
          className={`grid gap-3 ${
            compact
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
          }`}
        >
          {STYLE_ORDER.map((style) => {
            const meta = STOREFRONT_STYLE_META[style];
            const isSelected = effectiveSelected === style;
            const inputId = `${groupId}-${style}`;
            const previewHref = normalizedSlug
              ? `/store/${encodeURIComponent(normalizedSlug)}?previewStyle=${style}`
              : null;

            return (
              <div
                key={style}
                className={`relative flex flex-col justify-between rounded-2xl border p-3.5 transition-all ${
                  isSelected
                    ? "border-primary bg-mint-subtle/35 ring-1 ring-primary/30 shadow-level-1"
                    : "border-outline-variant/80 bg-surface-card hover:border-primary/60"
                } ${
                  disabled || styleMutation.isPending
                    ? "opacity-70"
                    : ""
                }`}
              >
                <label
                  htmlFor={inputId}
                  className={`flex flex-col gap-2.5 ${
                    disabled || styleMutation.isPending
                      ? "cursor-not-allowed"
                      : "cursor-pointer"
                  }`}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name={`storefront-style-${groupId}`}
                    value={style}
                    checked={isSelected}
                    disabled={disabled || styleMutation.isPending}
                    onChange={() => handleSelectStyle(style)}
                    className="sr-only"
                  />

                  <StylePreviewArtwork style={style} selected={isSelected} />

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-on-surface">
                        {meta.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isSelected
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container text-on-surface-variant"
                        }`}
                      >
                        {isSelected && <Icon name="check" size={12} />}
                        <span>{STYLE_BADGE_TEXT[style]}</span>
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {meta.description}
                    </p>
                  </div>
                </label>

                {previewHref && (
                  <div className="mt-2.5 pt-2 border-t border-outline-variant/40 flex justify-end">
                    <a
                      href={previewHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                    >
                      <span>Vista previa</span>
                      <Icon name="open_in_new" size={14} />
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      {styleMutation.isPending && (
        <p
          role="status"
          className="inline-flex items-center gap-2 text-xs font-semibold text-on-surface-variant"
        >
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 rounded-full border-2 border-primary border-t-transparent animate-spin"
          />
          <span>Guardando estilo del storefront...</span>
        </p>
      )}

      {statusMessage && !styleMutation.isPending && (
        <p
          role={statusMessage.type === "error" ? "alert" : "status"}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
            statusMessage.type === "error" ? "text-error" : "text-primary"
          }`}
        >
          <Icon
            name={statusMessage.type === "error" ? "error" : "check_circle"}
            size={15}
          />
          <span>{statusMessage.text}</span>
        </p>
      )}
    </div>
  );
}
