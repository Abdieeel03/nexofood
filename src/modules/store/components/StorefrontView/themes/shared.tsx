"use client";

import React from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Pagination } from "@/components/ui/Pagination";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatCurrencyPEN } from "@/lib/format";
import type { StorefrontProductResponse } from "@/schemas/catalog.schema";
import type { StorefrontThemeProps } from "./types";

export const StorefrontStatusAlerts: React.FC<{
  props: StorefrontThemeProps;
}> = ({ props }) => {
  const {
    tenant,
    menu,
    isStoreOpen,
    storeInactive,
    storeClosed,
    scheduleText,
    cartFeedbackError,
    onDismissCartError,
  } = props;

  return (
    <>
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
            ? `El horario de atención de ${tenant.name} es de ${scheduleText}. Puedes explorar el menú, pero los pedidos y el checkout estarán disponibles únicamente cuando el restaurante esté abierto.`
            : `${tenant.name} se encuentra cerrado en este momento y no está recibiendo pedidos.`}
        </Alert>
      )}

      {!storeClosed && !menu.onlinePaymentsEnabled && (
        <Alert variant="warning" title="Checkout en línea no disponible">
          Este restaurante aún no tiene habilitados los pagos en línea con
          Mercado Pago. Puedes revisar el menú, pero el checkout permanecerá
          deshabilitado hasta que el comercio conecte su pasarela.
        </Alert>
      )}

      {cartFeedbackError && (
        <Alert variant="danger" onDismiss={onDismissCartError}>
          {cartFeedbackError}
        </Alert>
      )}
    </>
  );
};

interface StorefrontSearchFormProps {
  tenantName: string;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  roundedClass?: string;
  submitClassName?: string;
}

export const StorefrontSearchForm: React.FC<StorefrontSearchFormProps> = ({
  tenantName,
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  roundedClass = "rounded-xl",
  submitClassName,
}) => {
  return (
    <search>
      <form
        onSubmit={onSearchSubmit}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <div
          style={{
            backgroundColor: "var(--sf-surface)",
            borderColor: "var(--sf-border-strong)",
            color: "var(--sf-ink)",
          }}
          className={`flex-1 flex items-center border px-3.5 py-2 transition-colors ${roundedClass}`}
        >
          <Icon
            name="search"
            size={20}
            className="mr-2.5 shrink-0 opacity-75"
          />
          <label htmlFor="storefront-product-search" className="sr-only">
            Buscar platos en {tenantName}
          </label>
          <input
            id="storefront-product-search"
            name="search"
            type="search"
            enterKeyHint="search"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder={`Buscar platos en ${tenantName}...`}
            style={{ color: "var(--sf-ink)" }}
            className="w-full bg-transparent placeholder:opacity-65 focus:outline-none text-sm"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchInputChange("")}
              aria-label="Limpiar búsqueda"
              className="p-1.5 rounded-full hover:bg-black/5 cursor-pointer"
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        <button
          type="submit"
          style={{
            backgroundColor: "var(--sf-accent)",
            color: "var(--sf-accent-ink)",
          }}
          className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer min-h-[42px] ${roundedClass} ${
            submitClassName ?? ""
          }`}
        >
          Buscar
        </button>
      </form>
    </search>
  );
};

interface FilteredResultsShellProps {
  props: StorefrontThemeProps;
  skeletonClassName?: string;
  renderProducts: (products: StorefrontProductResponse[]) => React.ReactNode;
}

export const FilteredResultsShell: React.FC<FilteredResultsShellProps> = ({
  props,
  skeletonClassName = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",
  renderProducts,
}) => {
  const {
    isFilteringLoading,
    isFilteringFetching,
    isFilterError,
    filterError,
    filteredProductsPage,
    onPageChange,
    onClearFilters,
  } = props;

  return (
    <section aria-label="Resultados de búsqueda" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="sf-font-display text-xl font-extrabold flex items-center gap-2">
          <span>Resultados del menú</span>
          {isFilteringFetching && (
            <Icon name="sync" size={18} className="animate-spin" />
          )}
        </h2>
        <button
          type="button"
          onClick={onClearFilters}
          style={{ color: "var(--sf-accent)" }}
          className="text-xs font-bold hover:underline cursor-pointer"
        >
          Ver menú completo
        </button>
      </div>

      {isFilteringLoading ? (
        <div className={skeletonClassName}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              style={{ backgroundColor: "var(--sf-surface-alt)" }}
              className="h-36 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : isFilterError ? (
        <Alert variant="danger">{getApiErrorMessage(filterError)}</Alert>
      ) : !filteredProductsPage ||
        filteredProductsPage.content.length === 0 ? (
        <div
          style={{
            backgroundColor: "var(--sf-surface)",
            borderColor: "var(--sf-border)",
          }}
          className="rounded-2xl border p-10 text-center space-y-3"
        >
          <Icon
            name="search_off"
            size={36}
            className="mx-auto opacity-55"
          />
          <p className="font-bold">No encontramos platos con esos criterios</p>
          <Button variant="outline" size="sm" onClick={onClearFilters}>
            Mostrar todo el menú
          </Button>
        </div>
      ) : (
        <>
          {renderProducts(filteredProductsPage.content)}

          <Pagination
            page={filteredProductsPage.page}
            totalPages={filteredProductsPage.totalPages}
            totalElements={filteredProductsPage.totalElements}
            pageSize={filteredProductsPage.size}
            first={filteredProductsPage.first}
            last={filteredProductsPage.last}
            isLoading={isFilteringFetching}
            onPageChange={onPageChange}
          />
        </>
      )}
    </section>
  );
};

export const EmptyMenuPlaceholder: React.FC = () => (
  <div
    style={{
      backgroundColor: "var(--sf-surface)",
      borderColor: "var(--sf-border)",
    }}
    className="rounded-2xl border p-10 text-center space-y-2"
  >
    <Icon name="restaurant_menu" size={36} className="mx-auto opacity-55" />
    <p className="font-bold">
      Este restaurante aún no tiene productos publicados
    </p>
  </div>
);

export const MobileCartFloatingBar: React.FC<{
  props: StorefrontThemeProps;
}> = ({ props }) => {
  const { user, cart, cartUnitsCount, onOpenCart } = props;
  if (!user || !cart || cartUnitsCount <= 0) return null;

  return (
    <div className="fixed bottom-4 inset-x-4 sm:left-auto sm:right-6 sm:w-auto z-30 lg:hidden">
      <button
        type="button"
        onClick={onOpenCart}
        style={{
          backgroundColor: "var(--sf-secondary)",
          color: "var(--sf-secondary-ink)",
        }}
        className="w-full sm:w-auto flex items-center justify-between gap-5 px-5 py-3.5 rounded-2xl shadow-level-3 font-extrabold text-sm cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <Icon name="shopping_cart" size={20} />
          <span className="tabular-nums">Ver carrito ({cartUnitsCount})</span>
        </span>
        <span className="tabular-nums">{formatCurrencyPEN(cart.total)}</span>
      </button>
    </div>
  );
};
