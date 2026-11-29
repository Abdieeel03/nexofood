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

function ClassicProductCard({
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
    <article className="group flex flex-col bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border border-[#dec0b7]/45">
      <div className="relative w-full h-56 overflow-hidden bg-[#ffe9e4]">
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
              height={320}
              className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                outOfStock ? "grayscale opacity-60" : ""
              }`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#8b716a]">
              <Icon name="restaurant_menu" size={40} />
            </div>
          )}
        </button>

        {hasDiscount && (
          <div className="absolute top-3 left-3 bg-[#781f00] text-white px-3 py-1 rounded-lg text-[11px] font-semibold uppercase tracking-wider shadow-md flex items-center gap-1">
            <Icon name="star" size={14} />
            <span>
              {product.activePromotionName ?? "Especial"}
              {product.discountPercentage !== null
                ? ` -${Math.round(product.discountPercentage)}%`
                : ""}
            </span>
          </div>
        )}

        {outOfStock && (
          <div className="absolute top-3 right-3 bg-[#b6191a] text-white px-3 py-1 rounded-lg text-[11px] font-semibold uppercase tracking-wider shadow-sm">
            Agotado
          </div>
        )}

        <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-md px-3 py-1 rounded-lg shadow-sm flex items-baseline gap-1.5">
          <span className="sf-font-display text-lg font-bold text-[#781f00] tabular-nums">
            {formatCurrencyPEN(product.finalPrice)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-[#8b716a] line-through tabular-nums">
              {formatCurrencyPEN(product.basePrice)}
            </span>
          )}
        </div>
      </div>

      <div className="p-6 flex flex-col flex-1 justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onOpenDetail}
            className="text-left cursor-pointer"
          >
            <h3 className="sf-font-display text-xl font-semibold text-[#781f00] mb-2 leading-snug group-hover:text-[#b6191a] transition-colors">
              {product.name}
            </h3>
          </button>
          {product.description && (
            <p className="text-sm text-[#57423c] leading-relaxed line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        <div className="pt-4 border-t border-[#ffe9e4] flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[#57423c] text-xs">
            <Icon name="skillet" size={16} className="text-[#781f00]" />
            <span>{outOfStock ? "Sin disponibilidad" : "Receta de casa"}</span>
          </div>

          {currentQty === 0 ? (
            <button
              type="button"
              disabled={disabled || isMutating}
              onClick={onQuickAdd}
              className="px-4 py-2 rounded-lg bg-[#ffe2db] hover:bg-[#781f00] hover:text-white text-[#781f00] text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-45 disabled:hover:bg-[#ffe2db] disabled:hover:text-[#781f00] cursor-pointer disabled:cursor-not-allowed"
            >
              {outOfStock ? "Agotado" : "Pedir"}
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-[#fff1ed] border border-[#dec0b7] rounded-lg p-1">
              <button
                type="button"
                disabled={storeClosed || isMutating}
                onClick={onDecrement}
                aria-label={`Quitar una unidad de ${product.name}`}
                className="w-7 h-7 rounded bg-white text-[#781f00] hover:bg-[#ffe2db] flex items-center justify-center disabled:opacity-45 cursor-pointer"
              >
                <Icon name={currentQty === 1 ? "delete" : "remove"} size={15} />
              </button>
              <span className="min-w-5 text-center text-xs font-bold tabular-nums text-[#380c02]">
                {currentQty}
              </span>
              <button
                type="button"
                disabled={disabled || isMutating || currentQty >= product.stock}
                onClick={onIncrement}
                aria-label={`Agregar otra unidad de ${product.name}`}
                className="w-7 h-7 rounded bg-[#781f00] text-white hover:bg-[#b6191a] flex items-center justify-center disabled:opacity-40 cursor-pointer"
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

export const ClassicTheme: React.FC<{ props: StorefrontThemeProps }> = ({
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
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {products.map((product) => (
        <ClassicProductCard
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
      {/* Classic Heritage Split Hero with Local Logo & Framed Banner */}
      <section className="relative w-full overflow-hidden bg-[#ffe2db]/70 py-10 lg:py-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Column: Logo, Tradition Badge & Headline */}
            <div className="lg:col-span-7 flex flex-col items-start">
              <div className="flex flex-wrap items-center gap-3 mb-5">
                {logoUrl ? (
                  <Image
                    src={logoUrl}
                    alt={`Logo de ${tenant.name}`}
                    width={56}
                    height={56}
                    className="w-14 h-14 rounded-xl object-cover bg-white shadow-sm border border-[#dec0b7] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-[#781f00] text-white font-bold text-lg flex items-center justify-center shadow-sm shrink-0">
                    {brandInitials}
                  </div>
                )}

                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#ffe9e4] text-[#781f00] shadow-xs">
                  <Icon name="verified" size={17} />
                  <span className="text-[11px] uppercase tracking-widest font-semibold">
                    {tenant.name}
                  </span>
                  <Badge
                    variant={isStoreOpen ? "success" : "danger"}
                    size="sm"
                    dot
                  >
                    {isStoreOpen ? "Abierto" : "Cerrado"}
                  </Badge>
                </div>
              </div>

              <h1 className="sf-font-display text-3xl sm:text-5xl font-bold text-[#781f00] tracking-tight leading-[1.14] mb-4">
                El auténtico sabor tradicional de nuestra mesa
              </h1>

              <p className="text-base sm:text-lg text-[#57423c] max-w-xl mb-7 leading-relaxed">
                {tenant.address
                  ? `${tenant.address}. `
                  : ""}
                Recetas preparadas con dedicación en {tenant.name}. Explora la
                carta y realiza tu pedido en línea.
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                <a
                  href="#carta-tradicional"
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#781f00] text-white text-sm font-semibold shadow-md hover:bg-[#b6191a] transition-all"
                >
                  <Icon name="restaurant_menu" size={19} />
                  <span>Explorar la Carta</span>
                </a>
                <a
                  href="#cobertura-classic"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-lg bg-white text-[#781f00] text-sm font-semibold shadow-xs hover:bg-[#ffe9e4] transition-all"
                >
                  <Icon name="distance" size={19} />
                  <span>Cobertura de Envío</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-6 pt-8 mt-7 border-t border-[#dec0b7]/60 w-full max-w-lg">
                {scheduleText && (
                  <div className="flex flex-col">
                    <span className="sf-font-display text-lg sm:text-xl font-bold text-[#781f00] tabular-nums">
                      {scheduleText}
                    </span>
                    <span className="text-[11px] uppercase text-[#57423c] tracking-wider">
                      Horario hoy
                    </span>
                  </div>
                )}
                <div className="flex flex-col">
                  <span className="sf-font-display text-lg sm:text-xl font-bold text-[#781f00] tabular-nums">
                    {formatCurrencyPEN(tenant.defaultDeliveryFee)}
                  </span>
                  <span className="text-[11px] uppercase text-[#57423c] tracking-wider">
                    Envío base
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="sf-font-display text-lg sm:text-xl font-bold text-[#781f00] tabular-nums">
                    {tenant.deliveryRadiusKm.toFixed(1)} km
                  </span>
                  <span className="text-[11px] uppercase text-[#57423c] tracking-wider">
                    Radio reparto
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Classic Framed Local Banner */}
            <div className="lg:col-span-5 relative">
              <div className="relative p-3 bg-white rounded-xl shadow-xl">
                <div className="relative w-full h-[320px] sm:h-[380px] lg:h-[430px] rounded-lg overflow-hidden bg-[#ffe9e4]">
                  {bannerUrl ? (
                    <Image
                      src={bannerUrl}
                      alt={`Portada de ${tenant.name}`}
                      fill
                      priority
                      sizes="(max-width: 1024px) 100vw, 40vw"
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#781f00] via-[#9a3412] to-[#542112]" />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-[#542112]/85 via-transparent to-transparent flex flex-col justify-end p-6 text-white">
                    <span className="text-[11px] uppercase tracking-widest text-[#ffdbd1]">
                      Carta Oficial
                    </span>
                    <p className="sf-font-display text-xl font-semibold text-white">
                      {tenant.name}
                    </p>
                  </div>
                </div>

                {/* Floating Decorative Stamp */}
                <div className="hidden sm:flex absolute -bottom-4 -left-4 bg-[#ffdbd1] p-3.5 rounded-xl shadow-md items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#781f00] text-white flex items-center justify-center">
                    <Icon name="local_fire_department" size={22} />
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#57423c]">
                      Pedidos en Línea
                    </p>
                    <p className="text-xs font-bold text-[#781f00]">
                      {isStoreOpen ? "Cocina Abierta" : "Fuera de Horario"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Status Alerts */}
      <div className="max-w-[1200px] mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-3">
        <StorefrontStatusAlerts props={props} />
      </div>

      {/* Search & Category Plaque Buttons */}
      <section id="carta-tradicional" className="w-full py-8 scroll-mt-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 text-[#781f00] text-xs font-semibold uppercase tracking-wider mb-1.5">
                <Icon name="menu_book" size={16} />
                <span>La Carta de la Casa</span>
              </div>
              <h2 className="sf-font-display text-2xl sm:text-3xl font-semibold text-[#781f00]">
                Especialidades &amp; Platos Tradicionales
              </h2>
            </div>

            <form
              onSubmit={onSearchSubmit}
              className="w-full lg:w-96 relative"
            >
              <div className="flex items-center bg-[#fff1ed] border border-[#dec0b7]/70 rounded-xl shadow-xs px-4 py-2.5">
                <Icon
                  name="search"
                  size={20}
                  className="text-[#781f00] mr-2.5 shrink-0"
                />
                <label htmlFor="classic-dish-search" className="sr-only">
                  Buscar platos en {tenant.name}
                </label>
                <input
                  id="classic-dish-search"
                  type="search"
                  enterKeyHint="search"
                  value={searchInput}
                  onChange={(e) => onSearchInputChange(e.target.value)}
                  placeholder={`Buscar un antojo en ${tenant.name}...`}
                  className="w-full bg-transparent border-none outline-none text-sm text-[#380c02] placeholder:text-[#57423c]/70"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => onSearchInputChange("")}
                    aria-label="Limpiar búsqueda"
                    className="p-1 text-[#781f00] cursor-pointer"
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
              </div>
            </form>
          </div>

          {categoryChips.length > 0 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-2 sf-no-scrollbar">
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className={`whitespace-nowrap px-5 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wider shadow-xs transition-all cursor-pointer ${
                  selectedCategoryId === null
                    ? "bg-[#781f00] text-white"
                    : "bg-[#ffe2db] text-[#380c02] hover:bg-[#ffdbd1]"
                }`}
              >
                Toda la Carta
              </button>
              {categoryChips.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(active ? null : cat.id)}
                    className={`whitespace-nowrap px-5 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wider shadow-xs transition-all cursor-pointer ${
                      active
                        ? "bg-[#781f00] text-white"
                        : "bg-[#ffe2db] text-[#380c02] hover:bg-[#ffdbd1]"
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

      {/* Traditional Menu Catalog */}
      <section className="w-full pb-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          {isFiltering ? (
            <FilteredResultsShell props={props} renderProducts={renderGrid} />
          ) : !hasAnyMenuProducts ? (
            <EmptyMenuPlaceholder />
          ) : (
            <div className="space-y-12">
              {menu.categories.map((cat) => {
                if (cat.products.length === 0) return null;
                return (
                  <div
                    key={cat.id}
                    id={`cat-${cat.id}`}
                    className="scroll-mt-24 space-y-5"
                  >
                    <div className="flex items-baseline justify-between border-b border-[#dec0b7] pb-2">
                      <h3 className="sf-font-display text-2xl font-semibold text-[#781f00]">
                        {cat.name}
                      </h3>
                      <span className="text-xs text-[#57423c] tabular-nums">
                        {cat.products.length} platos
                      </span>
                    </div>
                    {renderGrid(cat.products)}
                  </div>
                );
              })}

              {menu.uncategorizedProducts.length > 0 && (
                <div id="cat-uncategorized" className="scroll-mt-24 space-y-5">
                  <div className="flex items-baseline justify-between border-b border-[#dec0b7] pb-2">
                    <h3 className="sf-font-display text-2xl font-semibold text-[#781f00]">
                      Otros productos
                    </h3>
                    <span className="text-xs text-[#57423c] tabular-nums">
                      {menu.uncategorizedProducts.length} platos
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
        id="cobertura-classic"
        className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pb-10 scroll-mt-24"
      >
        <CoverageEstimator tenant={tenant} />
      </section>

      {/* Heritage Quote Strip */}
      <section className="w-full py-12 bg-[#fff1ed]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-xl p-6 sm:p-8 shadow-xs border border-[#dec0b7]/45 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#ffdbd1] text-[#781f00] flex items-center justify-center shrink-0">
                <Icon name="fireplace" size={26} />
              </div>
              <div>
                <h3 className="sf-font-display text-lg font-semibold text-[#781f00]">
                  Hospitalidad y sazón de {tenant.name}
                </h3>
                <p className="text-xs text-[#57423c] mt-0.5">
                  Preparamos cada orden al momento con ingredientes frescos y
                  entrega directa a tu mesa o domicilio.
                </p>
              </div>
            </div>
            <a
              href="#carta-tradicional"
              className="shrink-0 px-6 py-3 rounded-lg bg-[#781f00] hover:bg-[#b6191a] text-white text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Volver a la Carta
            </a>
          </div>
        </div>
      </section>

      <MobileCartFloatingBar props={props} />
    </div>
  );
};
