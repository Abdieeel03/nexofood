"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN, formatScheduleRange } from "@/lib/format";
import type { CartItemResponse } from "@/schemas/cart.schema";
import type {
  StorefrontMenuResponse,
  StorefrontProductResponse,
} from "@/schemas/catalog.schema";
import type { TenantResponse } from "@/schemas/tenant.schema";
import { useStoreUi } from "@/stores/store-ui.store";
import {
  useAddCartItemMutation,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "../../mutations/use-cart-mutations";
import { useStoreMeQuery } from "../../queries/use-store-auth-query";
import { useStoreCartQuery } from "../../queries/use-store-cart-query";
import {
  useStorefrontCategoriesQuery,
  useStorefrontMenuQuery,
  useStorefrontProductsQuery,
  useTenantBySlugQuery,
} from "../../queries/use-storefront-catalog-queries";
import { CoverageEstimator } from "./CoverageEstimator";
import { DeliveryPromoCard } from "../DeliveryPromoCard/DeliveryPromoCard";
import { StoreProductCard } from "./StoreProductCard";

interface StorefrontViewProps {
  slug: string;
  initialTenant: TenantResponse;
  initialMenu: StorefrontMenuResponse;
}

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  slug,
  initialTenant,
  initialMenu,
}) => {
  const openCart = useStoreUi((s) => s.openCart);
  const openAuthDialog = useStoreUi((s) => s.openAuthDialog);
  const openProductDialog = useStoreUi((s) => s.openProductDialog);
  const openShareDialog = useStoreUi((s) => s.openShareDialog);

  const { data: tenant = initialTenant } = useTenantBySlugQuery(
    slug,
    initialTenant
  );
  const { data: menu = initialMenu } = useStorefrontMenuQuery(
    slug,
    initialMenu,
    tenant.isActive
  );
  const { data: categories = [] } = useStorefrontCategoriesQuery(
    slug,
    tenant.isActive
  );

  const { data: user } = useStoreMeQuery();
  const { data: cart } = useStoreCartQuery(slug, Boolean(user));

  const addItemMutation = useAddCartItemMutation(slug);
  const updateItemMutation = useUpdateCartItemMutation(slug);
  const removeItemMutation = useRemoveCartItemMutation(slug);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null
  );
  const [page, setPage] = useState(0);
  const [cartFeedbackError, setCartFeedbackError] = useState<string | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const isFiltering =
    debouncedSearch.length > 0 || selectedCategoryId !== null;

  const {
    data: filteredProductsPage,
    isLoading: isFilteringLoading,
    isFetching: isFilteringFetching,
    isError: isFilterError,
    error: filterError,
  } = useStorefrontProductsQuery(
    slug,
    {
      categoryId: selectedCategoryId ?? undefined,
      search: debouncedSearch || undefined,
      page,
      size: 12,
    },
    tenant.isActive && isFiltering
  );

  const cartItemsByProductId = useMemo(() => {
    const map = new Map<string, CartItemResponse>();
    if (cart?.items) {
      for (const item of cart.items) {
        map.set(item.productId, item);
      }
    }
    return map;
  }, [cart]);

  const cartUnitsCount = useMemo(
    () => cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
    [cart]
  );

  const isMutatingCart =
    addItemMutation.isPending ||
    updateItemMutation.isPending ||
    removeItemMutation.isPending;

  const isStoreOpen =
    tenant.isActive && (menu.isOpen ?? tenant.isOpen) !== false;
  const scheduleText = formatScheduleRange(
    menu.openingTime ?? tenant.openingTime,
    menu.closingTime ?? tenant.closingTime
  );

  const handleQuickAdd = async (product: StorefrontProductResponse) => {
    setCartFeedbackError(null);
    if (!isStoreOpen || product.stock === 0 || !product.isAvailable) {
      return;
    }

    if (!user) {
      openAuthDialog(slug, "login", async () => {
        try {
          await addItemMutation.mutateAsync({
            productId: product.id,
            quantity: 1,
          });
        } catch (err) {
          setCartFeedbackError(getApiErrorMessage(err));
        }
      });
      return;
    }

    try {
      await addItemMutation.mutateAsync({
        productId: product.id,
        quantity: 1,
      });
    } catch (err) {
      setCartFeedbackError(getApiErrorMessage(err));
    }
  };

  const handleIncrement = async (
    product: StorefrontProductResponse,
    cartItem: CartItemResponse
  ) => {
    setCartFeedbackError(null);
    try {
      await updateItemMutation.mutateAsync({
        itemId: cartItem.id,
        payload: { quantity: Math.min(product.stock, cartItem.quantity + 1) },
      });
    } catch (err) {
      setCartFeedbackError(getApiErrorMessage(err));
    }
  };

  const handleDecrement = async (cartItem: CartItemResponse) => {
    setCartFeedbackError(null);
    try {
      if (cartItem.quantity <= 1) {
        await removeItemMutation.mutateAsync(cartItem.id);
      } else {
        await updateItemMutation.mutateAsync({
          itemId: cartItem.id,
          payload: { quantity: cartItem.quantity - 1 },
        });
      }
    } catch (err) {
      setCartFeedbackError(getApiErrorMessage(err));
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDebouncedSearch(searchInput.trim());
    setPage(0);
  };

  const clearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedCategoryId(null);
    setPage(0);
  };

  const categoryChips = useMemo(() => {
    if (categories.length > 0) {
      return categories.map((c) => ({ id: c.id, name: c.name }));
    }
    return menu.categories.map((c) => ({ id: c.id, name: c.name }));
  }, [categories, menu.categories]);

  const storeInactive = !tenant.isActive;
  const storeClosed = !isStoreOpen;
  const hasAnyMenuProducts =
    menu.categories.some((c) => c.products.length > 0) ||
    menu.uncategorizedProducts.length > 0;

  return (
    <div className="w-full pb-28 lg:pb-12">
      {/* Portada a sangre del restaurante */}
      <section className="relative w-full">
        <div className="relative h-48 sm:h-64 lg:h-72 w-full bg-inverse-surface overflow-hidden">
          {tenant.bannerUrl ? (
            <Image
              src={tenant.bannerUrl}
              alt={`Portada de ${tenant.name}`}
              width={1600}
              height={420}
              priority
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary via-on-primary-fixed-variant to-inverse-surface flex items-center justify-center">
              <Icon name="restaurant" size={64} className="text-white/20" />
            </div>
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-inverse-surface/75 via-inverse-surface/20 to-transparent"
          />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-14 sm:-mt-16 relative z-10">
          <div className="rounded-3xl border border-outline-variant/50 bg-surface-card p-5 sm:p-7 shadow-level-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl bg-surface-card border-2 border-outline-variant/40 shadow-level-1 overflow-hidden flex items-center justify-center shrink-0">
                  {tenant.logoUrl ? (
                    <Image
                      src={tenant.logoUrl}
                      alt={`Logo de ${tenant.name}`}
                      width={88}
                      height={88}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl font-extrabold text-primary">
                      {tenant.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight truncate">
                      {tenant.name}
                    </h1>
                    <Badge variant={isStoreOpen ? "success" : "danger"} dot>
                      {isStoreOpen ? "Abierto ahora" : "Cerrado"}
                    </Badge>
                  </div>

                  <dl className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-semibold text-on-surface-variant">
                    {scheduleText && (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <Icon
                          name="schedule"
                          size={15}
                          className="text-primary shrink-0"
                        />
                        <dt className="sr-only">Horario</dt>
                        <dd className="tabular-nums text-on-surface">
                          {scheduleText}
                        </dd>
                      </div>
                    )}
                    {tenant.address && (
                      <div className="inline-flex items-center gap-1.5 min-w-0">
                        <Icon
                          name="location_on"
                          size={15}
                          className="text-primary shrink-0"
                        />
                        <dt className="sr-only">Dirección</dt>
                        <dd className="truncate">{tenant.address}</dd>
                      </div>
                    )}
                    {tenant.phone && (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <Icon
                          name="call"
                          size={15}
                          className="text-primary shrink-0"
                        />
                        <dt className="sr-only">Teléfono</dt>
                        <dd className="tabular-nums">{tenant.phone}</dd>
                      </div>
                    )}
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <Icon
                        name="payments"
                        size={15}
                        className="text-primary shrink-0"
                      />
                      <dt className="sr-only">Envío base</dt>
                      <dd className="tabular-nums">
                        Envío desde {formatCurrencyPEN(tenant.defaultDeliveryFee)}
                        {tenant.maxDeliveryFee !== null &&
                          ` · Máx. ${formatCurrencyPEN(tenant.maxDeliveryFee)}`}
                      </dd>
                    </div>
                    {tenant.deliveryEnabled !== false &&
                      tenant.freeDeliveryMinSubtotal !== null &&
                      tenant.freeDeliveryMinSubtotal > 0 && (
                        <div className="inline-flex items-center shrink-0">
                          <Badge variant="success" size="sm">
                            Delivery gratis ≥{" "}
                            {formatCurrencyPEN(tenant.freeDeliveryMinSubtotal)}
                          </Badge>
                        </div>
                      )}
                  </dl>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  icon="share"
                  iconPosition="left"
                  onClick={openShareDialog}
                >
                  Compartir local
                </Button>
                {user && cart && cartUnitsCount > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    icon="shopping_cart"
                    iconPosition="left"
                    onClick={openCart}
                    className="hidden lg:inline-flex"
                  >
                    Ver pedido ({cartUnitsCount}) · {formatCurrencyPEN(cart.total)}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-5 space-y-5">
        {storeInactive && (
          <Alert variant="danger" title="Tienda temporalmente inactiva">
            Este restaurante no está recibiendo pedidos en este momento.
          </Alert>
        )}

        {!storeInactive && !isStoreOpen && (
          <Alert
            variant="warning"
            title="Restaurante cerrado en este momento"
          >
            {scheduleText
              ? `El horario de atención de ${tenant.name} es de ${scheduleText}. Puedes explorar la carta, pero los pedidos se habilitan cuando el local abra.`
              : `${tenant.name} se encuentra cerrado en este momento y no está recibiendo pedidos.`}
          </Alert>
        )}

        {!storeClosed && !menu.onlinePaymentsEnabled && (
          <Alert variant="warning" title="Pagos en línea en configuración">
            Este restaurante aún no habilitó los pagos con Mercado Pago. Puedes
            explorar el menú, pero el checkout permanecerá deshabilitado
            temporalmente.
          </Alert>
        )}

        {!storeInactive && (
          <DeliveryPromoCard
            freeDeliveryMinSubtotal={
              tenant.freeDeliveryMinSubtotal ?? menu.freeDeliveryMinSubtotal
            }
            maxDeliveryFee={tenant.maxDeliveryFee ?? menu.maxDeliveryFee}
            cartSubtotal={cart?.total ?? null}
            deliveryEnabled={tenant.deliveryEnabled !== false}
            variant="banner"
          />
        )}

        {!storeInactive && <CoverageEstimator tenant={tenant} />}

        {cartFeedbackError && (
          <Alert
            variant="danger"
            onDismiss={() => setCartFeedbackError(null)}
          >
            {cartFeedbackError}
          </Alert>
        )}
      </div>

      {/* Barra sticky unificada: buscador + categorías */}
      {!storeInactive && (
        <div className="sticky top-16 z-30 mt-6 bg-surface/95 backdrop-blur-md border-y border-outline-variant/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center gap-3">
            <search className="md:w-80 shrink-0">
              <form onSubmit={handleSearchSubmit} className="relative">
                <div className="flex items-center rounded-full border border-outline-variant bg-surface-card px-3.5 py-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-colors">
                  <Icon
                    name="search"
                    size={18}
                    className="text-on-surface-variant mr-2 shrink-0"
                  />
                  <label htmlFor="storefront-product-search" className="sr-only">
                    Buscar platos en {tenant.name}
                  </label>
                  <input
                    id="storefront-product-search"
                    name="search"
                    type="search"
                    enterKeyHint="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Buscar en la carta..."
                    className="w-full bg-transparent text-sm text-on-surface placeholder:text-outline focus:outline-none"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => setSearchInput("")}
                      aria-label="Limpiar búsqueda"
                      className="p-0.5 rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  )}
                </div>
              </form>
            </search>

            {categoryChips.length > 0 && (
              <div
                role="group"
                aria-label="Filtrar por categoría"
                className="flex items-center gap-2 overflow-x-auto hide-scrollbar py-0.5 min-w-0 flex-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(null);
                    setPage(0);
                  }}
                  aria-pressed={selectedCategoryId === null}
                  className={`shrink-0 px-4 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                    selectedCategoryId === null
                      ? "bg-primary text-on-primary border-primary shadow-level-1"
                      : "bg-surface-card text-on-surface border-outline-variant hover:border-primary"
                  }`}
                >
                  Toda la carta
                </button>
                {categoryChips.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId(active ? null : cat.id);
                        setPage(0);
                      }}
                      aria-pressed={active}
                      className={`shrink-0 px-4 py-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-primary text-on-primary border-primary shadow-level-1"
                          : "bg-surface-card text-on-surface border-outline-variant hover:border-primary"
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Contenido de la carta */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        {!storeInactive && isFiltering ? (
          <section aria-label="Resultados de búsqueda" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-on-surface flex items-center gap-2">
                <span>Resultados</span>
                {isFilteringFetching && (
                  <Icon
                    name="sync"
                    size={18}
                    className="animate-spin text-primary"
                  />
                )}
              </h2>
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                Ver toda la carta
              </button>
            </div>

            {isFilteringLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-36 rounded-2xl bg-surface-container-high animate-pulse"
                  />
                ))}
              </div>
            ) : isFilterError ? (
              <Alert variant="danger">
                {getApiErrorMessage(filterError)}
              </Alert>
            ) : !filteredProductsPage ||
              filteredProductsPage.content.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant/60 bg-surface-card p-10 text-center space-y-3">
                <Icon
                  name="search_off"
                  size={36}
                  className="text-outline mx-auto"
                />
                <p className="font-bold text-on-surface">
                  No encontramos platos con esos criterios
                </p>
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Mostrar toda la carta
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredProductsPage.content.map((product) => (
                    <StoreProductCard
                      key={product.id}
                      product={product}
                      storeClosed={storeClosed}
                      cartItem={cartItemsByProductId.get(product.id)}
                      isMutating={isMutatingCart}
                      onOpenDetail={() =>
                        openProductDialog(slug, product.id, product)
                      }
                      onQuickAdd={() => handleQuickAdd(product)}
                      onIncrement={() => {
                        const existing = cartItemsByProductId.get(product.id);
                        if (existing) handleIncrement(product, existing);
                      }}
                      onDecrement={() => {
                        const existing = cartItemsByProductId.get(product.id);
                        if (existing) handleDecrement(existing);
                      }}
                    />
                  ))}
                </div>

                <Pagination
                  page={filteredProductsPage.page}
                  totalPages={filteredProductsPage.totalPages}
                  totalElements={filteredProductsPage.totalElements}
                  pageSize={filteredProductsPage.size}
                  first={filteredProductsPage.first}
                  last={filteredProductsPage.last}
                  isLoading={isFilteringFetching}
                  onPageChange={setPage}
                />
              </>
            )}
          </section>
        ) : !storeInactive ? (
          <div className="space-y-10">
            {!hasAnyMenuProducts ? (
              <div className="rounded-2xl border border-outline-variant/60 bg-surface-card p-12 text-center space-y-2">
                <Icon
                  name="restaurant_menu"
                  size={38}
                  className="text-outline mx-auto"
                />
                <p className="font-bold text-on-surface">
                  Este restaurante aún no tiene productos publicados
                </p>
              </div>
            ) : (
              <>
                {menu.categories
                  .filter((category) => category.products.length > 0)
                  .map((category) => (
                    <section
                      key={category.id}
                      id={`cat-${category.id}`}
                      className="scroll-mt-32 space-y-4"
                    >
                      <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant/40 pb-2.5">
                        <div>
                          <h2 className="text-xl sm:text-2xl font-extrabold text-on-surface tracking-tight">
                            {category.name}
                          </h2>
                          {category.description && (
                            <p className="text-sm text-on-surface-variant mt-0.5">
                              {category.description}
                            </p>
                          )}
                        </div>
                        <span className="text-xs font-bold text-on-surface-variant tabular-nums shrink-0">
                          {category.products.length}{" "}
                          {category.products.length === 1
                            ? "opción"
                            : "opciones"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {category.products.map((product) => (
                          <StoreProductCard
                            key={product.id}
                            product={product}
                            storeClosed={storeClosed}
                            cartItem={cartItemsByProductId.get(product.id)}
                            isMutating={isMutatingCart}
                            onOpenDetail={() =>
                              openProductDialog(slug, product.id, product)
                            }
                            onQuickAdd={() => handleQuickAdd(product)}
                            onIncrement={() => {
                              const existing = cartItemsByProductId.get(
                                product.id
                              );
                              if (existing) handleIncrement(product, existing);
                            }}
                            onDecrement={() => {
                              const existing = cartItemsByProductId.get(
                                product.id
                              );
                              if (existing) handleDecrement(existing);
                            }}
                          />
                        ))}
                      </div>
                    </section>
                  ))}

                {menu.uncategorizedProducts.length > 0 && (
                  <section
                    id="cat-uncategorized"
                    className="scroll-mt-32 space-y-4"
                  >
                    <div className="flex items-baseline justify-between gap-3 border-b border-outline-variant/40 pb-2.5">
                      <h2 className="text-xl sm:text-2xl font-extrabold text-on-surface tracking-tight">
                        Otros platos
                      </h2>
                      <span className="text-xs font-bold text-on-surface-variant tabular-nums shrink-0">
                        {menu.uncategorizedProducts.length}{" "}
                        {menu.uncategorizedProducts.length === 1
                          ? "opción"
                          : "opciones"}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {menu.uncategorizedProducts.map((product) => (
                        <StoreProductCard
                          key={product.id}
                          product={product}
                          storeClosed={storeClosed}
                          cartItem={cartItemsByProductId.get(product.id)}
                          isMutating={isMutatingCart}
                          onOpenDetail={() =>
                            openProductDialog(slug, product.id, product)
                          }
                          onQuickAdd={() => handleQuickAdd(product)}
                          onIncrement={() => {
                            const existing = cartItemsByProductId.get(
                              product.id
                            );
                            if (existing) handleIncrement(product, existing);
                          }}
                          onDecrement={() => {
                            const existing = cartItemsByProductId.get(
                              product.id
                            );
                            if (existing) handleDecrement(existing);
                          }}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        ) : null}
      </div>

      {/* Barra inferior rápida de carrito en móvil/tablet */}
      {user && cart && cartUnitsCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:w-auto z-30 lg:hidden">
          <button
            type="button"
            onClick={openCart}
            className="w-full sm:w-auto flex items-center justify-between gap-5 px-5 py-3.5 rounded-2xl bg-secondary-container text-on-secondary shadow-cta font-extrabold text-sm cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Icon name="shopping_cart" size={20} />
              <span className="tabular-nums">
                Ver carrito ({cartUnitsCount})
              </span>
            </span>
            <span className="tabular-nums">
              {formatCurrencyPEN(cart.total)}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
