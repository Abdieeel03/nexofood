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

function ModernProductCard({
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
    <article className="group flex flex-col bg-white rounded-2xl shadow-[0_4px_16px_-2px_rgba(24,24,27,0.05)] hover:shadow-[0_12px_32px_-4px_rgba(249,115,22,0.16)] transition-all duration-300 overflow-hidden border border-[#e0c0b1]/35">
      <div className="relative w-full h-52 overflow-hidden bg-[#eeedf7]">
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
            <div className="w-full h-full flex items-center justify-center text-[#8c7164]">
              <Icon name="restaurant_menu" size={40} />
            </div>
          )}
        </button>

        {hasDiscount && (
          <div className="absolute top-3 left-3 bg-[#ffdf9f] text-[#261a00] px-3 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1 shadow-sm">
            <Icon name="local_fire_department" size={14} />
            <span>
              {product.activePromotionName ?? "Oferta"}
              {product.discountPercentage !== null
                ? ` -${Math.round(product.discountPercentage)}%`
                : ""}
            </span>
          </div>
        )}

        {outOfStock && (
          <div className="absolute top-3 right-3 bg-[#ba1a1a] text-white px-3 py-1 rounded-full text-[11px] font-bold shadow-sm">
            Agotado
          </div>
        )}
      </div>

      <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={onOpenDetail}
              className="text-left cursor-pointer"
            >
              <h3 className="sf-font-display text-lg font-bold text-[#1a1b22] leading-snug line-clamp-2 group-hover:text-[#9d4300] transition-colors">
                {product.name}
              </h3>
            </button>
            <div className="text-right shrink-0">
              <span className="sf-font-display text-lg font-extrabold text-[#9d4300] tabular-nums block">
                {formatCurrencyPEN(product.finalPrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-[#8c7164] line-through tabular-nums">
                  {formatCurrencyPEN(product.basePrice)}
                </span>
              )}
            </div>
          </div>

          {product.description && (
            <p className="text-[13px] text-[#584237] leading-relaxed line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        <div className="pt-2 flex items-center justify-between gap-3">
          {currentQty === 0 ? (
            <button
              type="button"
              disabled={disabled || isMutating}
              onClick={onQuickAdd}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold text-sm px-5 py-2.5 rounded-full shadow-sm active:scale-[0.98] disabled:bg-[#e3e1ec] disabled:text-[#8c7164] disabled:shadow-none transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              <Icon name="add_shopping_cart" size={18} />
              <span>{outOfStock ? "Agotado" : "Agregar"}</span>
            </button>
          ) : (
            <div className="w-full flex items-center justify-between bg-[#eeedf7] rounded-full p-1">
              <button
                type="button"
                disabled={storeClosed || isMutating}
                onClick={onDecrement}
                aria-label={`Quitar una unidad de ${product.name}`}
                className="w-9 h-9 rounded-full bg-white text-[#1a1b22] hover:bg-[#e8e7f1] flex items-center justify-center shadow-xs disabled:opacity-45 cursor-pointer"
              >
                <Icon name={currentQty === 1 ? "delete" : "remove"} size={18} />
              </button>
              <span className="text-sm font-extrabold tabular-nums text-[#1a1b22]">
                {currentQty} en carrito
              </span>
              <button
                type="button"
                disabled={disabled || isMutating || currentQty >= product.stock}
                onClick={onIncrement}
                aria-label={`Agregar otra unidad de ${product.name}`}
                className="w-9 h-9 rounded-full bg-[#f97316] text-white hover:bg-[#ea580c] flex items-center justify-center shadow-xs disabled:opacity-40 cursor-pointer"
              >
                <Icon name="add" size={18} />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export const ModernTheme: React.FC<{ props: StorefrontThemeProps }> = ({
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
        <ModernProductCard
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
      {/* Top Hero Banner with Local Banner & Logo */}
      <section className="relative w-full overflow-hidden bg-[#2f3038] text-[#f1effa]">
        {bannerUrl ? (
          <Image
            src={bannerUrl}
            alt={`Portada de ${tenant.name}`}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center scale-105"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#2f3038] via-[#4a2511] to-[#9d4300]" />
        )}

        <div className="absolute inset-0 bg-gradient-to-r from-[#2f3038]/95 via-[#2f3038]/82 to-[#2f3038]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#2f3038] via-transparent to-[#2f3038]/40" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-14 lg:py-24 flex flex-col justify-center min-h-[440px] lg:min-h-[520px]">
          <div className="max-w-2xl space-y-5">
            {/* Local Logo & Status Badge */}
            <div className="flex flex-wrap items-center gap-3.5">
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  alt={`Logo de ${tenant.name}`}
                  width={64}
                  height={64}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover bg-white ring-2 ring-white/25 shadow-xl shrink-0"
                />
              ) : (
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#f97316] text-white font-extrabold text-xl flex items-center justify-center ring-2 ring-white/25 shadow-xl shrink-0">
                  {brandInitials}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#ffb690]">
                    {tenant.name}
                  </span>
                  <Badge
                    variant={isStoreOpen ? "success" : "danger"}
                    size="sm"
                    dot
                  >
                    {isStoreOpen ? "Abierto ahora" : "Cerrado"}
                  </Badge>
                </div>
                {tenant.address && (
                  <p className="text-xs text-[#e3e1ec]/80 flex items-center gap-1">
                    <Icon name="location_on" size={14} />
                    <span>{tenant.address}</span>
                  </p>
                )}
              </div>
            </div>

            <h1 className="sf-font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-[#f1effa]">
              Sabor auténtico directo a tu mesa,{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f97316] to-[#ffdf9f]">
                hecho al instante
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#e3e1ec]/90 max-w-xl leading-relaxed">
              Explora la carta oficial de {tenant.name}, personaliza tu pedido y
              recíbelo con seguimiento en tiempo real.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#menu-catalog"
                className="inline-flex items-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold text-sm px-7 py-3.5 rounded-full shadow-[0_12px_32px_-4px_rgba(249,115,22,0.4)] transition-all active:scale-95"
              >
                <Icon name="restaurant_menu" size={18} />
                <span>Ver Carta y Ordenar</span>
              </a>
              <a
                href="#cobertura-local"
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur-md text-[#f1effa] font-bold text-sm px-6 py-3.5 rounded-full transition-all"
              >
                <Icon name="two_wheeler" size={18} />
                <span>Verificar Cobertura</span>
              </a>
            </div>

            {/* Trust Stats */}
            <div className="pt-4 grid grid-cols-3 gap-4 max-w-md border-t border-white/10">
              {scheduleText && (
                <div>
                  <span className="sf-font-display text-base sm:text-lg font-bold text-white block tabular-nums">
                    {scheduleText}
                  </span>
                  <span className="text-xs text-[#e3e1ec]/75">Horario hoy</span>
                </div>
              )}
              <div>
                <span className="sf-font-display text-base sm:text-lg font-bold text-white block tabular-nums">
                  {formatCurrencyPEN(tenant.defaultDeliveryFee)}
                </span>
                <span className="text-xs text-[#e3e1ec]/75">Envío base</span>
              </div>
              <div>
                <span className="sf-font-display text-base sm:text-lg font-bold text-[#ffdbca] block tabular-nums">
                  {tenant.deliveryRadiusKm.toFixed(1)} km
                </span>
                <span className="text-xs text-[#e3e1ec]/75">Cobertura</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Status Alerts */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-12 pt-6 space-y-3">
        <StorefrontStatusAlerts props={props} />
      </div>

      {/* Interactive Menu Section: Search, Filters & Catalog */}
      <section
        id="menu-catalog"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-8 sm:py-10 space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f97316] animate-pulse" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9d4300]">
                Carta Activa de Hoy
              </span>
            </div>
            <h2 className="sf-font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1a1b22]">
              Nuestra Selección Caliente &amp; Fresca
            </h2>
            <p className="text-sm text-[#584237]">
              Selecciona tu categoría favorita o busca por plato o ingrediente.
            </p>
          </div>
        </div>

        {/* Pill Search Bar */}
        <form onSubmit={onSearchSubmit} className="relative w-full">
          <div className="flex items-center bg-white rounded-full shadow-[0_4px_20px_-2px_rgba(24,24,27,0.06)] border border-[#e0c0b1]/45 px-5 py-3">
            <Icon name="search" size={22} className="text-[#8c7164] mr-3 shrink-0" />
            <label htmlFor="modern-menu-search" className="sr-only">
              Buscar platos en {tenant.name}
            </label>
            <input
              id="modern-menu-search"
              type="search"
              enterKeyHint="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder={`Buscar platos en ${tenant.name}...`}
              className="w-full bg-transparent text-sm text-[#1a1b22] placeholder:text-[#8c7164] focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => onSearchInputChange("")}
                aria-label="Limpiar búsqueda"
                className="p-1 text-[#8c7164] hover:text-[#1a1b22] cursor-pointer"
              >
                <Icon name="close" size={18} />
              </button>
            )}
          </div>
        </form>

        {/* Modern Category Pills */}
        {categoryChips.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-2 sf-no-scrollbar">
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategoryId === null
                  ? "bg-[#2f3038] text-[#f1effa] shadow-md"
                  : "bg-white text-[#584237] hover:text-[#1a1b22] shadow-xs border border-[#e0c0b1]/40"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#f97316]" />
              <span>Todos</span>
            </button>

            {categoryChips.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(active ? null : cat.id)}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? "bg-[#2f3038] text-[#f1effa] shadow-md"
                      : "bg-white text-[#584237] hover:text-[#1a1b22] shadow-xs border border-[#e0c0b1]/40"
                  }`}
                >
                  <span>{cat.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Catalog Grid or Filtered Results */}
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
                  <div className="flex items-baseline justify-between border-b border-[#e0c0b1]/45 pb-2.5">
                    <h3 className="sf-font-display text-xl sm:text-2xl font-extrabold text-[#1a1b22]">
                      {cat.name}
                    </h3>
                    <span className="text-xs font-bold text-[#8c7164] tabular-nums">
                      {cat.products.length} platos
                    </span>
                  </div>
                  {renderGrid(cat.products)}
                </div>
              );
            })}

            {menu.uncategorizedProducts.length > 0 && (
              <div id="cat-uncategorized" className="scroll-mt-24 space-y-5">
                <div className="flex items-baseline justify-between border-b border-[#e0c0b1]/45 pb-2.5">
                  <h3 className="sf-font-display text-xl sm:text-2xl font-extrabold text-[#1a1b22]">
                    Otros productos
                  </h3>
                  <span className="text-xs font-bold text-[#8c7164] tabular-nums">
                    {menu.uncategorizedProducts.length} platos
                  </span>
                </div>
                {renderGrid(menu.uncategorizedProducts)}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Coverage Estimator */}
      <section
        id="cobertura-local"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 pb-8 scroll-mt-24"
      >
        <CoverageEstimator tenant={tenant} />
      </section>

      {/* Brand Pillars Section */}
      <section className="w-full bg-[#f4f2fd] py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white p-6 rounded-2xl shadow-xs space-y-2">
              <div className="w-10 h-10 rounded-full bg-[#ffdbca] text-[#341100] flex items-center justify-center">
                <Icon name="two_wheeler" size={20} />
              </div>
              <h3 className="sf-font-display text-base font-bold text-[#1a1b22]">
                Entrega Directa
              </h3>
              <p className="text-xs text-[#584237] leading-relaxed">
                Pedido directo a {tenant.name} con cálculo de cobertura y
                seguimiento en vivo hasta tu puerta.
              </p>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-xs space-y-2">
              <div className="w-10 h-10 rounded-full bg-[#ffdf9f] text-[#261a00] flex items-center justify-center">
                <Icon name="restaurant" size={20} />
              </div>
              <h3 className="sf-font-display text-base font-bold text-[#1a1b22]">
                Preparado al Momento
              </h3>
              <p className="text-xs text-[#584237] leading-relaxed">
                Precios actualizados, disponibilidad en tiempo real y atención
                directa desde cocina.
              </p>
            </div>
            <div className="bg-white p-6 rounded-2xl shadow-xs space-y-2">
              <div className="w-10 h-10 rounded-full bg-[#ffb690]/40 text-[#582200] flex items-center justify-center">
                <Icon name="verified_user" size={20} />
              </div>
              <h3 className="sf-font-display text-base font-bold text-[#1a1b22]">
                Pago Seguro
              </h3>
              <p className="text-xs text-[#584237] leading-relaxed">
                Checkout protegido y confirmación inmediata de tu orden en
                línea.
              </p>
            </div>
          </div>
        </div>
      </section>

      <MobileCartFloatingBar props={props} />
    </div>
  );
};
