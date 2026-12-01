"use client";

import React from "react";
import { Icon } from "@/components/ui/Icon";
import { formatCurrencyPEN } from "@/lib/format";

interface DeliveryPromoCardProps {
  freeDeliveryMinSubtotal?: number | null;
  maxDeliveryFee?: number | null;
  cartSubtotal?: number | null;
  deliveryEnabled?: boolean;
  variant?: "banner" | "compact";
  className?: string;
}

export const DeliveryPromoCard: React.FC<DeliveryPromoCardProps> = ({
  freeDeliveryMinSubtotal,
  maxDeliveryFee,
  cartSubtotal,
  deliveryEnabled = true,
  variant = "banner",
  className = "",
}) => {
  if (!deliveryEnabled) {
    return null;
  }

  const hasFreeRule =
    typeof freeDeliveryMinSubtotal === "number" &&
    Number.isFinite(freeDeliveryMinSubtotal) &&
    freeDeliveryMinSubtotal > 0;
  const hasMaxCap =
    typeof maxDeliveryFee === "number" &&
    Number.isFinite(maxDeliveryFee) &&
    maxDeliveryFee >= 0;

  if (!hasFreeRule && !hasMaxCap) {
    return null;
  }

  const hasSubtotal =
    typeof cartSubtotal === "number" &&
    Number.isFinite(cartSubtotal) &&
    cartSubtotal > 0;

  const isFreeUnlocked =
    hasFreeRule && hasSubtotal && cartSubtotal >= freeDeliveryMinSubtotal;
  const remainingForFree =
    hasFreeRule && hasSubtotal
      ? Math.max(0, freeDeliveryMinSubtotal - cartSubtotal)
      : hasFreeRule
        ? freeDeliveryMinSubtotal
        : 0;
  const progressPct =
    hasFreeRule && hasSubtotal
      ? Math.min(100, Math.round((cartSubtotal / freeDeliveryMinSubtotal) * 100))
      : 0;

  if (variant === "compact") {
    if (hasFreeRule) {
      return (
        <div
          role="status"
          className={[
            "rounded-xl border p-3 text-xs space-y-2 transition-colors",
            isFreeUnlocked
              ? "bg-mint-subtle/75 border-primary/40 text-on-primary-fixed"
              : "bg-surface-container-low border-primary-fixed-dim/70 text-on-surface",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className="flex items-start gap-2.5">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                isFreeUnlocked
                  ? "bg-primary text-on-primary"
                  : "bg-mint-subtle text-primary"
              }`}
            >
              <Icon
                name={isFreeUnlocked ? "verified" : "local_shipping"}
                size={16}
              />
            </div>
            <div className="min-w-0 flex-1">
              {isFreeUnlocked ? (
                <>
                  <p className="font-extrabold text-primary">
                    ¡Tienes delivery gratis!
                  </p>
                  <p className="text-on-surface-variant leading-snug mt-0.5 tabular-nums">
                    Superaste el mínimo de{" "}
                    <span className="font-bold text-on-surface">
                      {formatCurrencyPEN(freeDeliveryMinSubtotal)}
                    </span>{" "}
                    (no aplica a retiro o consumo en local).
                  </p>
                </>
              ) : hasSubtotal ? (
                <>
                  <p className="font-bold text-on-surface tabular-nums">
                    ¡Te faltan{" "}
                    <span className="text-primary font-extrabold">
                      {formatCurrencyPEN(remainingForFree)}
                    </span>{" "}
                    para tener delivery gratis!
                  </p>
                  <p className="text-on-surface-variant leading-snug mt-0.5 tabular-nums">
                    Envío a domicilio gratis por compras desde{" "}
                    {formatCurrencyPEN(freeDeliveryMinSubtotal)}.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold text-on-surface tabular-nums">
                    Delivery gratis desde{" "}
                    <span className="text-primary font-extrabold">
                      {formatCurrencyPEN(freeDeliveryMinSubtotal)}
                    </span>
                  </p>
                  <p className="text-on-surface-variant leading-snug mt-0.5">
                    Alcanza ese monto en tu pedido y no pagas costo de envío.
                  </p>
                </>
              )}
            </div>
          </div>

          <div
            aria-hidden="true"
            className="h-1.5 w-full rounded-full bg-surface-container-high overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isFreeUnlocked ? "bg-primary" : "bg-primary/80"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      );
    }

    return (
      <div
        role="status"
        className={[
          "rounded-xl border border-[#bae6fd] bg-[#f0f9ff] px-3 py-2.5 text-xs text-[#0c4a6e] flex items-center gap-2",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <Icon name="local_shipping" size={16} className="text-[#0284c7] shrink-0" />
        <p className="tabular-nums">
          Tarifa de envío con tope máximo de{" "}
          <span className="font-bold">{formatCurrencyPEN(maxDeliveryFee!)}</span>.
        </p>
      </div>
    );
  }

  // Variant "banner" para el storefront
  if (hasFreeRule) {
    return (
      <section
        aria-label="Beneficios de envío a domicilio"
        role="status"
        className={[
          "rounded-2xl border p-4 shadow-level-1 transition-colors",
          isFreeUnlocked
            ? "bg-mint-subtle/80 border-primary/40"
            : "bg-gradient-to-r from-mint-subtle/70 via-surface-card to-surface-card border-primary-fixed-dim",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isFreeUnlocked
                  ? "bg-primary text-on-primary shadow-sm"
                  : "bg-mint-subtle text-primary"
              }`}
            >
              <Icon
                name={isFreeUnlocked ? "verified" : "local_shipping"}
                size={22}
              />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm sm:text-base font-extrabold text-on-surface tabular-nums">
                  {isFreeUnlocked
                    ? "¡Ya desbloqueaste delivery gratis!"
                    : hasSubtotal
                      ? `¡Te faltan ${formatCurrencyPEN(remainingForFree)} para delivery gratis!`
                      : `¡Delivery gratis por compras desde ${formatCurrencyPEN(freeDeliveryMinSubtotal)}!`}
                </p>
                {hasMaxCap && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-low border border-outline-variant/60 px-2.5 py-0.5 text-[11px] font-bold text-on-surface-variant tabular-nums">
                    <Icon name="shield" size={12} className="text-primary" />
                    Tope máx. envío: {formatCurrencyPEN(maxDeliveryFee!)}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-on-surface-variant tabular-nums">
                {isFreeUnlocked
                  ? `Tu carrito actual (${formatCurrencyPEN(cartSubtotal!)}) supera los ${formatCurrencyPEN(freeDeliveryMinSubtotal)} y el envío a domicilio te saldrá en S/ 0.00.`
                  : hasSubtotal
                    ? `Llevas ${formatCurrencyPEN(cartSubtotal!)} de ${formatCurrencyPEN(freeDeliveryMinSubtotal)}. Agrega un plato más y ahórrate el costo de envío.`
                    : `Al superar ${formatCurrencyPEN(freeDeliveryMinSubtotal)} en tu pedido, el costo de envío a domicilio será S/ 0.00.`}
              </p>
            </div>
          </div>

          <div className="sm:w-44 shrink-0 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-on-surface-variant tabular-nums">
              <span>{isFreeUnlocked ? "Completado" : "Progreso"}</span>
              <span className="text-primary">{progressPct}%</span>
            </div>
            <div
              aria-hidden="true"
              className="h-2 w-full rounded-full bg-surface-container-high overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Tope máximo de envío"
      role="status"
      className={[
        "rounded-2xl border border-[#bae6fd] bg-[#f0f9ff] px-4 py-3.5 text-[#0c4a6e] flex items-center gap-3",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="w-9 h-9 rounded-xl bg-white/80 text-[#0284c7] flex items-center justify-center shrink-0">
        <Icon name="shield" size={20} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-extrabold">
          Tarifa de envío con tope garantizado
        </p>
        <p className="text-xs sm:text-sm opacity-90 tabular-nums">
          Sin importar la distancia dentro del radio de reparto, el delivery nunca
          superará los{" "}
          <span className="font-bold">{formatCurrencyPEN(maxDeliveryFee!)}</span>.
        </p>
      </div>
    </section>
  );
};
