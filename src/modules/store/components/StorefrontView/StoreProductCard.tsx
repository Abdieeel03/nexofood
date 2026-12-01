"use client";

import React from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { formatCurrencyPEN } from "@/lib/format";
import type { CartItemResponse } from "@/schemas/cart.schema";
import type { StorefrontProductResponse } from "@/schemas/catalog.schema";

interface StoreProductCardProps {
  product: StorefrontProductResponse;
  storeClosed: boolean;
  cartItem?: CartItemResponse;
  isMutating: boolean;
  onOpenDetail: () => void;
  onQuickAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}

export const StoreProductCard: React.FC<StoreProductCardProps> = ({
  product,
  storeClosed,
  cartItem,
  isMutating,
  onOpenDetail,
  onQuickAdd,
  onIncrement,
  onDecrement,
}) => {
  const outOfStock = product.stock === 0 || !product.isAvailable;
  const disabled = storeClosed || outOfStock;

  const fallbackDiscountPct =
    product.basePrice > 0 && product.finalPrice < product.basePrice
      ? Math.round(
          ((product.basePrice - product.finalPrice) / product.basePrice) * 100
        )
      : product.basePrice > 0 && product.price < product.basePrice
        ? Math.round(
            ((product.basePrice - product.price) / product.basePrice) * 100
          )
        : null;

  const discountPct =
    product.discountPercentage !== null && product.discountPercentage > 0
      ? Math.round(product.discountPercentage)
      : fallbackDiscountPct && fallbackDiscountPct > 0
        ? fallbackDiscountPct
        : null;

  const savingsAmount =
    product.finalPrice < product.basePrice
      ? product.basePrice - product.finalPrice
      : product.price < product.basePrice
        ? product.basePrice - product.price
        : 0;

  const hasDiscount =
    product.finalPrice < product.basePrice ||
    product.price < product.basePrice ||
    (discountPct !== null && discountPct > 0) ||
    product.activePromotionName !== null;

  const currentQty = cartItem?.quantity ?? 0;

  return (
    <article
      className={[
        "group relative h-full flex gap-4 rounded-2xl border p-4 transition-all",
        !outOfStock && hasDiscount
          ? "bg-gradient-to-br from-surface-card via-surface-card to-tangerine-subtle/55 border-secondary-container/45 ring-1 ring-secondary-container/15 shadow-level-1 hover:shadow-level-2 hover:border-secondary-container/75"
          : "bg-surface-card border-outline-variant/50 shadow-level-1 hover:shadow-level-2 hover:border-primary/40",
      ].join(" ")}
    >
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        {(hasDiscount || outOfStock) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {hasDiscount && discountPct !== null && discountPct > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container px-2.5 py-0.5 text-[11px] font-extrabold tracking-tight text-on-secondary shadow-level-1">
                <Icon name="local_offer" size={12} />
                -{discountPct}% OFF
              </span>
            )}
            {hasDiscount && (
              <Badge variant="secondary" size="sm">
                {product.activePromotionName ?? "Promo especial"}
              </Badge>
            )}
            {outOfStock && (
              <Badge variant="danger" size="sm">
                Agotado
              </Badge>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onOpenDetail}
          className="text-left cursor-pointer"
        >
          <h3 className="font-bold text-base text-on-surface leading-snug line-clamp-2 group-hover:text-primary transition-colors">
            {product.name}
          </h3>
        </button>

        {product.description && (
          <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-2">
            {product.description}
          </p>
        )}

        <div className="mt-auto pt-2.5 flex flex-col gap-1">
          <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1">
            <span
              className={`font-extrabold text-base tabular-nums ${
                hasDiscount && !outOfStock ? "text-secondary" : "text-primary"
              }`}
            >
              {formatCurrencyPEN(product.finalPrice)}
            </span>
            {hasDiscount && savingsAmount > 0 && (
              <span className="text-xs text-on-surface-variant line-through tabular-nums">
                {formatCurrencyPEN(product.basePrice)}
              </span>
            )}
          </div>

          {hasDiscount && savingsAmount > 0 && !outOfStock && (
            <span className="inline-flex items-center gap-1 self-start rounded-md bg-mint-subtle px-2 py-0.5 text-[11px] font-extrabold text-on-primary-fixed-variant tabular-nums">
              <Icon name="bolt" size={13} className="text-primary" />
              ¡Ahorras {formatCurrencyPEN(savingsAmount)}!
            </span>
          )}
        </div>
      </div>

      <div className="relative shrink-0 w-28 h-28 sm:w-30 sm:h-30 self-center">
        <button
          type="button"
          onClick={onOpenDetail}
          aria-label={`Ver detalle de ${product.name}`}
          className="w-full h-full rounded-xl overflow-hidden bg-surface-container border border-outline-variant/40 flex items-center justify-center cursor-pointer"
        >
          {product.imageUrl ? (
            <Image
              src={product.imageUrl}
              alt={product.name}
              width={120}
              height={120}
              className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                outOfStock ? "grayscale opacity-60" : ""
              }`}
            />
          ) : (
            <Icon name="restaurant_menu" size={28} className="text-outline" />
          )}
        </button>

        {!outOfStock && discountPct !== null && discountPct > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -left-2 rounded-full bg-secondary-container px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-on-secondary shadow-level-2"
          >
            -{discountPct}%
          </span>
        )}

        {currentQty === 0 ? (
          <button
            type="button"
            disabled={disabled || isMutating}
            onClick={onQuickAdd}
            aria-label={
              outOfStock
                ? `${product.name} agotado`
                : `Agregar ${product.name} al carrito`
            }
            className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-secondary-container text-on-secondary shadow-level-2 hover:bg-secondary-accent disabled:bg-surface-container-highest disabled:text-outline disabled:shadow-none transition-all flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
          >
            <Icon name="add" size={20} weight={600} />
          </button>
        ) : (
          <div className="absolute bottom-2 right-2 flex items-center gap-0.5 bg-surface-card/95 backdrop-blur-sm rounded-full shadow-level-2 border border-outline-variant p-0.5">
            <button
              type="button"
              disabled={storeClosed || isMutating}
              onClick={onDecrement}
              aria-label={`Quitar una unidad de ${product.name}`}
              className="w-7 h-7 rounded-full text-on-surface hover:bg-surface-container flex items-center justify-center disabled:opacity-45 cursor-pointer"
            >
              <Icon name={currentQty === 1 ? "delete" : "remove"} size={15} />
            </button>
            <span className="min-w-4 text-center text-xs font-extrabold tabular-nums text-on-surface">
              {currentQty}
            </span>
            <button
              type="button"
              disabled={disabled || isMutating || currentQty >= product.stock}
              onClick={onIncrement}
              aria-label={`Agregar otra unidad de ${product.name}`}
              className="w-7 h-7 rounded-full bg-secondary-container text-on-secondary hover:bg-secondary-accent flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <Icon name="add" size={15} weight={600} />
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
