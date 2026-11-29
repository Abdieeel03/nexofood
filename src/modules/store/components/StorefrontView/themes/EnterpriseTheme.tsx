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

function EnterpriseProductCard({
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
    <article className="bg-white rounded-2xl overflow-hidden border border-slate-200/70 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-300 flex flex-col group">
      <div className="relative w-full h-52 overflow-hidden bg-slate-100">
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
            <div className="w-full h-full flex items-center justify-center text-slate-400">
              <Icon name="restaurant_menu" size={38} />
            </div>
          )}
        </button>

        {hasDiscount && (
          <div className="absolute top-3 left-3">
            <span className="bg-white/95 backdrop-blur-sm text-[#00236f] font-semibold text-xs px-2.5 py-1 rounded-full shadow-xs">
              {product.activePromotionName ?? "Oferta"}
              {product.discountPercentage !== null
                ? ` -${Math.round(product.discountPercentage)}%`
                : ""}
            </span>
          </div>
        )}

        {outOfStock && (
          <span className="absolute top-3 right-3 bg-rose-700/90 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full">
            Agotado
          </span>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1 gap-3">
        <div>
          <button
            type="button"
            onClick={onOpenDetail}
            className="text-left cursor-pointer"
          >
            <h3 className="sf-font-display text-lg font-bold text-slate-900 group-hover:text-[#00236f] transition-colors leading-snug line-clamp-2">
              {product.name}
            </h3>
          </button>
          {product.description && (
            <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] text-slate-400 block font-medium">
              Precio
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#00236f] tabular-nums">
                {formatCurrencyPEN(product.finalPrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-slate-400 line-through tabular-nums">
                  {formatCurrencyPEN(product.basePrice)}
                </span>
              )}
            </div>
          </div>

          {currentQty === 0 ? (
            <button
              type="button"
              disabled={disabled || isMutating}
              onClick={onQuickAdd}
              className="px-4 py-2 bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-semibold rounded-xl transition-all shadow-xs flex items-center gap-1 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{outOfStock ? "Agotado" : "Agregar"}</span>
              {!outOfStock && <Icon name="chevron_right" size={16} />}
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-xl p-1 border border-slate-200/80">
              <button
                type="button"
                disabled={storeClosed || isMutating}
                onClick={onDecrement}
                aria-label={`Quitar una unidad de ${product.name}`}
                className="w-7 h-7 rounded-lg bg-white text-slate-700 hover:bg-slate-50 flex items-center justify-center disabled:opacity-45 cursor-pointer"
              >
                <Icon name={currentQty === 1 ? "delete" : "remove"} size={15} />
              </button>
              <span className="min-w-5 text-center text-xs font-bold tabular-nums text-slate-900">
                {currentQty}
              </span>
              <button
                type="button"
                disabled={disabled || isMutating || currentQty >= product.stock}
                onClick={onIncrement}
                aria-label={`Agregar otra unidad de ${product.name}`}
                className="w-7 h-7 rounded-lg bg-[#00236f] text-white hover:bg-[#1e3a8a] flex items-center justify-center disabled:opacity-40 cursor-pointer"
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

export const EnterpriseTheme: React.FC<{ props: StorefrontThemeProps }> = ({
  props,
}) => {
  const {
    tenant,
    menu,
    isStoreOpen,
    storeClosed,
    scheduleText,
    cart,
    cartItemsByProductId,
    cartUnitsCount,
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
    onOpenCart,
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
        <EnterpriseProductCard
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
      {/* Executive Soft Top Bar + Hero Showcase */}
      <section className="w-full pt-6 pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-5">
          {/* Tenant Identity Bar with Local Logo */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  alt={`Logo de ${tenant.name}`}
                  width={48}
                  height={48}
                  className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#00236f] font-bold text-base shrink-0">
                  {brandInitials}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Tienda Oficial
                  </span>
                  <Badge
                    variant={isStoreOpen ? "success" : "danger"}
                    size="sm"
                    dot
                  >
                    {isStoreOpen ? "Activo" : "Cerrado"}
                  </Badge>
                </div>
                <h1 className="sf-font-display text-lg sm:text-xl font-bold text-slate-900 leading-tight truncate">
                  {tenant.name}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              {tenant.address && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  <Icon name="location_on" size={15} className="text-[#00236f]" />
                  <span className="truncate max-w-[220px]">{tenant.address}</span>
                </span>
              )}
              {cartUnitsCount > 0 && cart && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white font-semibold transition-colors cursor-pointer"
                >
                  <Icon name="shopping_bag" size={16} />
                  <span className="tabular-nums">
                    {cartUnitsCount} · {formatCurrencyPEN(cart.total)}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Hero Main Showcase Card with Local Banner */}
          <div className="relative bg-gradient-to-br from-white via-blue-50/30 to-amber-50/20 rounded-3xl border border-slate-200/80 p-6 sm:p-10 shadow-sm overflow-hidden">
            <div className="absolute -top-24 -right-24 w-96 h-96 bg-blue-100/50 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-amber-100/40 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/70 text-[#00236f] w-fit text-xs font-semibold tracking-wide">
                  <Icon name="star" size={16} className="text-[#904d00]" />
                  <span>Experiencia Gastronómica {tenant.name}</span>
                </div>

                <h2 className="sf-font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#00236f] tracking-tight leading-[1.15]">
                  Menús frescos, servicio puntual y pedidos sin fricción.
                </h2>

                <p className="text-slate-600 text-base leading-relaxed max-w-xl">
                  Explora nuestra carta completa, verifica tu zona de cobertura
                  en tiempo real y realiza tu pedido en línea con total
                  seguridad.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href="#catalogo"
                    className="px-6 py-3 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white font-semibold text-sm transition-all shadow-md shadow-[#00236f]/20 flex items-center gap-2"
                  >
                    <span>Ver Menú del Día</span>
                    <Icon name="arrow_downward" size={18} />
                  </a>
                  <a
                    href="#cobertura-enterprise"
                    className="px-5 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm border border-slate-200 transition-colors flex items-center gap-2 shadow-xs"
                  >
                    <Icon
                      name="distance"
                      size={18}
                      className="text-slate-500"
                    />
                    <span>Calcular Envío</span>
                  </a>
                </div>
              </div>

              {/* Right Column: Local Banner + Operational Summary */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="relative w-full h-48 sm:h-56 rounded-2xl overflow-hidden border border-slate-200/80 shadow-md bg-slate-100">
                  {bannerUrl ? (
                    <Image
                      src={bannerUrl}
                      alt={`Banner de ${tenant.name}`}
                      fill
                      priority
                      sizes="(max-width: 1024px) 100vw, 40vw"
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#00236f] via-[#1e3a8a] to-[#0f172a] flex flex-col items-center justify-center text-white p-6 text-center">
                      <Icon name="restaurant" size={34} className="mb-2 opacity-85" />
                      <span className="sf-font-display font-bold text-lg">
                        {tenant.name}
                      </span>
                    </div>
                  )}
                </div>

                <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-4 border border-slate-200/70 shadow-xs grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                    <span className="text-[11px] text-slate-500 block">
                      Envío base
                    </span>
                    <span className="text-base font-bold text-[#00236f] tabular-nums">
                      {formatCurrencyPEN(tenant.defaultDeliveryFee)}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                    <span className="text-[11px] text-slate-500 block">
                      Radio máximo
                    </span>
                    <span className="text-base font-bold text-emerald-700 tabular-nums">
                      {tenant.deliveryRadiusKm.toFixed(1)} km
                    </span>
                  </div>
                  {scheduleText && (
                    <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 col-span-2 flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        Horario de atención
                      </span>
                      <span className="text-xs font-bold text-slate-800 tabular-nums">
                        {scheduleText}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Status Alerts */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-4 space-y-3">
        <StorefrontStatusAlerts props={props} />
      </div>

      {/* Soft Filter and Search Controls */}
      <section className="w-full pb-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-4">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
            <form
              onSubmit={onSearchSubmit}
              className="relative w-full md:max-w-md flex items-center"
            >
              <Icon
                name="search"
                size={20}
                className="absolute left-3.5 text-slate-400 pointer-events-none"
              />
              <label htmlFor="enterprise-menu-search" className="sr-only">
                Buscar platos en {tenant.name}
              </label>
              <input
                id="enterprise-menu-search"
                type="search"
                enterKeyHint="search"
                value={searchInput}
                onChange={(e) => onSearchInputChange(e.target.value)}
                placeholder={`Buscar menú o plato en ${tenant.name}...`}
                className="w-full pl-10 pr-9 py-2.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-slate-800 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#00236f]/20 focus:border-[#00236f] transition-all placeholder:text-slate-400"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => onSearchInputChange("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-3 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </form>

            <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Precios en vivo
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#00236f]" />
                {menu.onlinePaymentsEnabled
                  ? "Pago en línea activo"
                  : "Solo catálogo"}
              </span>
            </div>
          </div>

          {categoryChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                  selectedCategoryId === null
                    ? "bg-[#00236f] text-white shadow-xs"
                    : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80"
                }`}
              >
                <Icon name="restaurant_menu" size={15} />
                <span>Todos los Menús</span>
              </button>

              {categoryChips.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(active ? null : cat.id)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-[#00236f] text-white shadow-xs"
                        : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80"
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
      <section id="catalogo" className="w-full pb-12 scroll-mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {isFiltering ? (
            <FilteredResultsShell props={props} renderProducts={renderGrid} />
          ) : !hasAnyMenuProducts ? (
            <EmptyMenuPlaceholder />
          ) : (
            <div className="space-y-10">
              {menu.categories.map((cat) => {
                if (cat.products.length === 0) return null;
                return (
                  <div
                    key={cat.id}
                    id={`cat-${cat.id}`}
                    className="scroll-mt-24 space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2 border-b border-slate-200/70">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-[#904d00]">
                          Categoría
                        </span>
                        <h2 className="sf-font-display text-2xl font-bold text-slate-900">
                          {cat.name}
                        </h2>
                      </div>
                      <span className="text-xs text-slate-500 font-medium tabular-nums">
                        {cat.products.length} opciones
                      </span>
                    </div>
                    {renderGrid(cat.products)}
                  </div>
                );
              })}

              {menu.uncategorizedProducts.length > 0 && (
                <div id="cat-uncategorized" className="scroll-mt-24 space-y-5">
                  <div className="flex items-end justify-between pb-2 border-b border-slate-200/70">
                    <h2 className="sf-font-display text-2xl font-bold text-slate-900">
                      Otros productos
                    </h2>
                    <span className="text-xs text-slate-500 font-medium tabular-nums">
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
        id="cobertura-enterprise"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 scroll-mt-24"
      >
        <CoverageEstimator tenant={tenant} />
      </section>

      {/* Soft Guarantees Section */}
      <section className="w-full py-10 bg-gradient-to-b from-transparent via-blue-50/40 to-transparent">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#00236f]">
                <Icon name="schedule" size={22} />
              </div>
              <h3 className="sf-font-display text-base font-bold text-slate-900">
                Despacho Puntual
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Seguimiento en tiempo real desde la confirmación en cocina hasta
                la entrega en tu dirección.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
                <Icon name="verified" size={22} />
              </div>
              <h3 className="sf-font-display text-base font-bold text-slate-900">
                Stock Verificado
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Disponibilidad y promociones sincronizadas directamente con el
                catálogo de {tenant.name}.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-[#904d00]">
                <Icon name="verified_user" size={22} />
              </div>
              <h3 className="sf-font-display text-base font-bold text-slate-900">
                Pago Seguro
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Transacciones protegidas con Mercado Pago y validación
                automática de cobertura.
              </p>
            </div>
          </div>
        </div>
      </section>

      <MobileCartFloatingBar props={props} />
    </div>
  );
};
