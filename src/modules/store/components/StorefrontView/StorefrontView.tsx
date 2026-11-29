"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatScheduleRange } from "@/lib/format";
import type { CartItemResponse } from "@/schemas/cart.schema";
import type {
  StorefrontMenuResponse,
  StorefrontProductResponse,
} from "@/schemas/catalog.schema";
import type { TenantResponse } from "@/schemas/tenant.schema";
import { useStoreUi } from "@/stores/store-ui.store";
import { useStoreTheme } from "../../context/StoreThemeContext";
import { useActiveSection } from "../../hooks/use-active-section";
import {
  useAddCartItemMutation,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from "../../mutations/use-cart-mutations";
import { useStoreMeQuery } from "../../queries/use-store-auth-query";
import { useStoreCartQuery } from "../../queries/use-store-cart-query";
import { storeKeys } from "../../queries/keys";
import {
  useStorefrontCategoriesQuery,
  useStorefrontMenuQuery,
  useStorefrontProductsQuery,
  useTenantBySlugQuery,
} from "../../queries/use-storefront-catalog-queries";
import {
  ClassicTheme,
  EnterpriseTheme,
  MinimalistTheme,
  ModernTheme,
  type StorefrontSectionEntry,
  type StorefrontThemeProps,
} from "./themes";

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
  const openCheckout = useStoreUi((s) => s.openCheckout);
  const openAuthDialog = useStoreUi((s) => s.openAuthDialog);
  const openProductDialog = useStoreUi((s) => s.openProductDialog);

  const queryClient = useQueryClient();
  const { activeStyle, setMenuStyleForSlug } = useStoreTheme();

  const { data: tenantData } = useTenantBySlugQuery(slug);
  const tenant = tenantData ?? initialTenant;

  useEffect(() => {
    if (!queryClient.getQueryData(storeKeys.tenantBySlug(slug))) {
      queryClient.setQueryData(storeKeys.tenantBySlug(slug), initialTenant);
    }
  }, [queryClient, slug, initialTenant]);
  const { data: menu = initialMenu } = useStorefrontMenuQuery(
    slug,
    initialMenu,
    tenant.isActive
  );
  const { data: categories = [] } = useStorefrontCategoriesQuery(
    slug,
    tenant.isActive
  );

  const resolvedMenuStyle =
    menu?.storefrontStyle ?? tenant?.storefrontStyle ?? "MODERN";

  useEffect(() => {
    setMenuStyleForSlug(slug, resolvedMenuStyle);
    return () => setMenuStyleForSlug(slug, null);
  }, [slug, resolvedMenuStyle, setMenuStyleForSlug]);

  const { data: user = null } = useStoreMeQuery();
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

  const sectionEntries = useMemo<StorefrontSectionEntry[]>(() => {
    const entries: StorefrontSectionEntry[] = menu.categories.map((cat) => ({
      id: `cat-${cat.id}`,
      name: cat.name,
      count: cat.products.length,
    }));
    if (menu.uncategorizedProducts.length > 0) {
      entries.push({
        id: "cat-uncategorized",
        name: "Otros productos",
        count: menu.uncategorizedProducts.length,
      });
    }
    return entries;
  }, [menu.categories, menu.uncategorizedProducts]);

  const activeSectionId = useActiveSection(sectionEntries.map((s) => s.id));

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
    () =>
      cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0,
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
    maxStock: number,
    cartItem: CartItemResponse
  ) => {
    setCartFeedbackError(null);
    try {
      await updateItemMutation.mutateAsync({
        itemId: cartItem.id,
        payload: { quantity: Math.min(maxStock, cartItem.quantity + 1) },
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

  const themeProps: StorefrontThemeProps = {
    slug,
    tenant,
    menu,
    isStoreOpen,
    storeInactive: !tenant.isActive,
    storeClosed: !isStoreOpen,
    scheduleText,
    user,
    cart,
    cartItemsByProductId,
    cartUnitsCount,
    isMutatingCart,
    cartFeedbackError,
    onDismissCartError: () => setCartFeedbackError(null),
    searchInput,
    onSearchInputChange: setSearchInput,
    onSearchSubmit: handleSearchSubmit,
    selectedCategoryId,
    onSelectCategory: (id) => {
      setSelectedCategoryId(id);
      setPage(0);
    },
    categoryChips,
    sectionEntries,
    activeSectionId,
    isFiltering,
    isFilteringLoading,
    isFilteringFetching,
    isFilterError,
    filterError,
    filteredProductsPage,
    onPageChange: setPage,
    onClearFilters: clearFilters,
    onOpenDetail: (product) => openProductDialog(slug, product.id, product),
    onQuickAdd: handleQuickAdd,
    onIncrement: handleIncrement,
    onDecrement: handleDecrement,
    onOpenCart: openCart,
    onOpenCheckout: openCheckout,
    onOpenAuth: () => openAuthDialog(slug, "login"),
  };

  switch (activeStyle) {
    case "MINIMALIST":
      return <MinimalistTheme props={themeProps} />;
    case "ENTERPRISE":
      return <EnterpriseTheme props={themeProps} />;
    case "CLASSIC":
      return <ClassicTheme props={themeProps} />;
    case "MODERN":
    default:
      return <ModernTheme props={themeProps} />;
  }
};
