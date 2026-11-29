"use client";

import React from "react";
import Image from "next/image";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { formatCurrencyPEN, getInitials } from "@/lib/format";
import type { CartItemResponse } from "@/schemas/cart.schema";
import type { StorefrontProductResponse } from "@/schemas/catalog.schema";
import { CoverageEstimator } from "../CoverageEstimator";
import {
  EmptyMenuPlaceholder,
  FilteredResultsShell,
  MobileCartFloatingBar,
  StorefrontStatusAlerts,
} from "./shared";
import type { StorefrontThemeProps } from "./types";

function MinimalistProductCard({
  product,
  storeClosed,
  cartItem,
  isMutating,
  onOpenDetail,
  onQuickAdd,
  onIncrement,
  onDecrement,
}: {
  product: StorefrontProductResponse;
  storeClosed: boolean;
  cartItem?: CartItemResponse;
  isMutating: boolean;
  onOpenDetail: () => void;
  onQuickAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}) {
  const outOfStock = product.stock === 0 || !product.isAvailable;
  const disabled = storeClosed || outOfStock;
  const hasDiscount =
    product.price < product.basePrice || product.activePromotionName !== null;
  const currentQty = cartItem?.quantity ?? 0;

  return (
    <article className="group flex flex-col bg-white rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 border border-[#bbcabf]/30">
      <div className="relative w-full aspect-[4/3] overflow-hidden bg-[#eceef0]">
        <button
          type="button"
          onClick={onOpenDetail}
          aria-label={`Ver detalle de ${product.name}`}
          className="w-full h-full block cursor-pointer"
        >
          {product.imageUrl ? (
            <Image
              src={product.imageUrl}
              alt={product.name}
              width={480}
              height={360}
              className={`w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
                outOfStock ? "grayscale opacity-60" : ""
              }`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#6c7a71]">
              <Icon name="restaurant_menu" size={36} />
            </div>
          )}
        </button>

        {hasDiscount && (
          <div className="absolute top-3.5 left-3.5 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#006c49]">
              {product.activePromotionName ?? "Oferta"}
              {product.discountPercentage !== null
                ? ` -${Math.round(product.discountPercentage)}%`
                : ""}
            </span>
          </div>
        )}

        {outOfStock && (
          <div className="absolute top-3.5 right-3.5 bg-[#ffdad6] px-3 py-1 rounded-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#93000a]">
              Agotado
            </span>
          </div>
        )}
      </div>

      <div className="p-6 flex flex-col flex-1 justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <button
              type="button"
              onClick={onOpenDetail}
              className="text-left cursor-pointer"
            >
              <h3 className="sf-font-display text-xl font-medium text-[#191c1e] group-hover:text-[#006c49] transition-colors leading-snug">
                {product.name}
              </h3>
            </button>
            <div className="text-right shrink-0">
              <span className="text-sm font-semibold text-[#191c1e] tabular-nums whitespace-nowrap block">
                {formatCurrencyPEN(product.finalPrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-[#6c7a71] line-through tabular-nums">
                  {formatCurrencyPEN(product.basePrice)}
                </span>
              )}
            </div>
          </div>

          {product.description && (
            <p className="text-sm text-[#3c4a42] leading-relaxed line-clamp-2 font-light">
              {product.description}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-[#eceef0] flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#6c7a71] uppercase tracking-wider">
            {outOfStock ? "Sin stock" : "Disponible hoy"}
          </span>

          {currentQty === 0 ? (
            <button
              type="button"
              disabled={disabled || isMutating}
              onClick={onQuickAdd}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#191c1e] hover:text-[#006c49] disabled:text-[#6c7a71]/50 transition-colors cursor-pointer disabled:cursor-not-allowed py-1"
            >
              <span>{outOfStock ? "Agotado" : "Añadir a la mesa"}</span>
              {!outOfStock && <Icon name="add" size={16} />}
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 bg-[#f2f4f6] rounded-full px-1.5 py-1">
              <button
                type="button"
                disabled={storeClosed || isMutating}
                onClick={onDecrement}
                aria-label={`Quitar una unidad de ${product.name}`}
                className="w-7 h-7 rounded-full bg-white text-[#191c1e] hover:bg-[#e6e8ea] flex items-center justify-center disabled:opacity-45 cursor-pointer"
              >
                <Icon name={currentQty === 1 ? "delete" : "remove"} size={15} />
              </button>
              <span className="min-w-5 text-center text-xs font-semibold tabular-nums text-[#191c1e]">
                {currentQty}
              </span>
              <button
                type="button"
                disabled={disabled || isMutating || currentQty >= product.stock}
                onClick={onIncrement}
                aria-label={`Agregar otra unidad de ${product.name}`}
                className="w-7 h-7 rounded-full bg-[#006c49] text-white hover:bg-[#005236] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <Icon name="add" size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export const MinimalistTheme: React.FC<{ props: StorefrontThemeProps }> = ({
  props,
}) => {
  const {
    tenant,
    menu,
    isStoreOpen,
    storeClosed,
    scheduleText,
    cartItemsByProductId,
    isMutatingCart,
    searchInput,
    onSearchInputChange,
    onSearchSubmit,
    selectedCategoryId,
    onSelectCategory,
    categoryChips,
    isFiltering,
    onOpenDetail,
    onQuickAdd,
    onIncrement,
    onDecrement,
  } = props;

  const logoUrl = menu.logoUrl ?? tenant.logoUrl;
  const bannerUrl = menu.bannerUrl ?? tenant.bannerUrl;
  const brandInitials = getInitials(tenant.name);

  const hasAnyMenuProducts =
    menu.categories.some((c) => c.products.length > 0) ||
    menu.uncategorizedProducts.length > 0;

  const renderGrid = (products: StorefrontProductResponse[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      {products.map((product) => (
        <MinimalistProductCard
          key={product.id}
          product={product}
          storeClosed={storeClosed}
          cartItem={cartItemsByProductId.get(product.id)}
          isMutating={isMutatingCart}
          onOpenDetail={() => onOpenDetail(product)}
          onQuickAdd={() => onQuickAdd(product)}
          onIncrement={() => {
            const ci = cartItemsByProductId.get(product.id);
            if (ci) onIncrement(product.stock, ci);
          }}
          onDecrement={() => {
            const ci = cartItemsByProductId.get(product.id);
            if (ci) onDecrement(ci);
          }}
        />
      ))}
    </div>
  );

  return (
    <div className="flex flex-col w-full pb-20 lg:pb-12">
      {/* Top Ambient Editorial Hero with Local Banner & Logo */}
      <section className="relative w-full overflow-hidden bg-[#f2f4f6]">
        <div className="relative w-full min-h-[420px] lg:min-h-[500px] flex items-end">
          {bannerUrl ? (
            <Image
              src={bannerUrl}
              alt={`Portada de ${tenant.name}`}
              fill
              priority
              sizes="100vw"
              className="object-cover object-center"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#eceef0] via-[#e0e3e5] to-[#d8dadc]" />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-[#f7f9fb] via-[#f7f9fb]/65 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#f7f9fb]/90 via-[#f7f9fb]/45 to-transparent" />

          <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-12 lg:py-16">
            <div className="max-w-2xl space-y-4">
              {/* Logo & Editorial Eyebrow */}
              <div className="flex flex-wrap items-center gap-3.5">
                {logoUrl ? (
                  <Image
                    src={logoUrl}
                    alt={`Logo de ${tenant.name}`}
                    width={56}
                    height={56}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover bg-white shadow-sm border border-[#bbcabf]/50 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#006c49] text-white font-semibold text-base flex items-center justify-center shadow-sm shrink-0">
                    {brandInitials}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5 text-[#3c4a42]">
                  <span className="text-xs font-semibold uppercase tracking-widest text-[#006c49]">
                    {tenant.name}
                  </span>
                  <span className="w-6 h-px bg-[#bbcabf]" />
                  <Badge
                    variant={isStoreOpen ? "success" : "danger"}
                    size="sm"
                    dot
                  >
                    {isStoreOpen ? "Abierto" : "Cerrado"}
                  </Badge>
                  {scheduleText && (
                    <span className="text-xs uppercase tracking-wider text-[#3c4a42] tabular-nums">
                      {scheduleText}
                    </span>
                  )}
                </div>
              </div>

              <h1 className="sf-font-display text-4xl sm:text-5xl lg:text-[3.25rem] tracking-tight text-[#191c1e] leading-[1.08] font-normal">
                Cocina honesta, ingredientes de estación.
              </h1>

              <p className="text-base sm:text-lg text-[#3c4a42] max-w-xl font-light leading-relaxed">
                {tenant.address
                  ? `${tenant.address} · `
                  : ""}
                Carta oficial de {tenant.name}. Selecciona tus platos y ordénalos
                sin distracciones.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href="#carta-completa"
                  className="inline-flex items-center justify-center bg-[#2d3133] text-[#eff1f3] text-xs font-semibold uppercase tracking-wider px-6 py-3 rounded-lg hover:bg-[#3c4a42] transition-colors"
                >
                  Explorar la Carta
                </a>
                <a
                  href="#cobertura-minimalist"
                  className="inline-flex items-center gap-1.5 text-[#191c1e] text-xs font-semibold uppercase tracking-wider px-4 py-3 rounded-lg hover:bg-[#eceef0] transition-colors"
                >
                  <span>Cobertura ({tenant.deliveryRadiusKm.toFixed(1)} km)</span>
                  <Icon name="arrow_downward" size={16} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Status Alerts */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-12 pt-6 space-y-3">
        <StorefrontStatusAlerts props={props} />
      </div>

      {/* Sticky Zen Filter Strip */}
      <section
        id="carta-completa"
        className="w-full sticky top-20 z-30 backdrop-blur-md bg-[#f7f9fb]/95 border-b border-[#bbcabf]/30 py-5 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <form
              onSubmit={onSearchSubmit}
              className="relative w-full max-w-lg flex items-center"
            >
              <Icon
                name="search"
                size={20}
                className="text-[#6c7a71] mr-2.5 shrink-0"
              />
              <label htmlFor="minimalist-search" className="sr-only">
                Buscar en {tenant.name}
              </label>
              <input
                id="minimalist-search"
                type="search"
                enterKeyHint="search"
                value={searchInput}
                onChange={(e) => onSearchInputChange(e.target.value)}
                placeholder={`Buscar platos en ${tenant.name}...`}
                className="w-full py-2 bg-transparent text-[#191c1e] text-sm placeholder:text-[#6c7a71] placeholder:font-light focus:outline-none border-b border-[#d8dadc] focus:border-[#006c49] transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => onSearchInputChange("")}
                  aria-label="Limpiar búsqueda"
                  className="p-1 text-[#6c7a71] hover:text-[#191c1e] cursor-pointer"
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </form>

            <div className="hidden md:flex items-center gap-2 text-[#3c4a42] text-xs shrink-0">
              <Icon name="filter_vintage" size={16} className="text-[#006c49]" />
              <span className="uppercase tracking-widest font-semibold">
                Carta Actualizada
              </span>
            </div>
          </div>

          {categoryChips.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sf-no-scrollbar">
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all cursor-pointer ${
                  selectedCategoryId === null
                    ? "bg-[#2d3133] text-[#eff1f3]"
                    : "bg-[#eceef0] text-[#3c4a42] hover:bg-[#e6e8ea] hover:text-[#191c1e]"
                }`}
              >
                Todo
              </button>
              {categoryChips.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(active ? null : cat.id)}
                    className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all cursor-pointer ${
                      active
                        ? "bg-[#2d3133] text-[#eff1f3]"
                        : "bg-[#eceef0] text-[#3c4a42] hover:bg-[#e6e8ea] hover:text-[#191c1e]"
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="w-full py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          {isFiltering ? (
            <FilteredResultsShell props={props} renderProducts={renderGrid} />
          ) : !hasAnyMenuProducts ? (
            <EmptyMenuPlaceholder />
          ) : (
            <div className="space-y-14">
              {menu.categories.map((cat) => {
                if (cat.products.length === 0) return null;
                return (
                  <div
                    key={cat.id}
                    id={`cat-${cat.id}`}
                    className="scroll-mt-44 space-y-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#e0e3e5] pb-3">
                      <div>
                        <span className="text-[11px] font-semibold tracking-widest text-[#006c49] uppercase">
                          Selección
                        </span>
                        <h2 className="sf-font-display text-2xl sm:text-3xl font-normal text-[#191c1e]">
                          {cat.name}
                        </h2>
                      </div>
                      <span className="text-xs text-[#6c7a71] tabular-nums">
                        {cat.products.length} opciones
                      </span>
                    </div>
                    {renderGrid(cat.products)}
                  </div>
                );
              })}

              {menu.uncategorizedProducts.length > 0 && (
                <div
                  id="cat-uncategorized"
                  className="scroll-mt-44 space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#e0e3e5] pb-3">
                    <h2 className="sf-font-display text-2xl sm:text-3xl font-normal text-[#191c1e]">
                      Otros productos
                    </h2>
                    <span className="text-xs text-[#6c7a71] tabular-nums">
                      {menu.uncategorizedProducts.length} opciones
                    </span>
                  </div>
                  {renderGrid(menu.uncategorizedProducts)}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Coverage Estimator */}
      <section
        id="cobertura-minimalist"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 pb-10 scroll-mt-40"
      >
        <CoverageEstimator tenant={tenant} />
      </section>

      {/* Editorial Philosophy Strip */}
      <section className="w-full bg-[#f2f4f6] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="p-6 bg-white rounded-xl shadow-xs space-y-1.5">
              <Icon name="distance" size={22} className="text-[#006c49]" />
              <h3 className="sf-font-display text-lg font-medium text-[#191c1e]">
                Cobertura Clara
              </h3>
              <p className="text-xs text-[#3c4a42] leading-relaxed">
                Envío base de {formatCurrencyPEN(tenant.defaultDeliveryFee)} en
                un radio de {tenant.deliveryRadiusKm.toFixed(1)} km.
              </p>
            </div>
            <div className="p-6 bg-white rounded-xl shadow-xs space-y-1.5">
              <Icon name="spa" size={22} className="text-[#006c49]" />
              <h3 className="sf-font-display text-lg font-medium text-[#191c1e]">
                Respeto al Producto
              </h3>
              <p className="text-xs text-[#3c4a42] leading-relaxed">
                Platos preparados al momento con disponibilidad sincronizada en
                cocina.
              </p>
            </div>
            <div className="p-6 bg-white rounded-xl shadow-xs space-y-1.5">
              <Icon name="verified_user" size={22} className="text-[#006c49]" />
              <h3 className="sf-font-display text-lg font-medium text-[#191c1e]">
                Checkout Protegido
              </h3>
              <p className="text-xs text-[#3c4a42] leading-relaxed">
                Pagos digitales seguros y seguimiento en vivo de tu pedido.
              </p>
            </div>
          </div>
        </div>
      </section>

      <MobileCartFloatingBar props={props} />
    </div>
  );
};
