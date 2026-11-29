import type React from "react";
import type { UserProfileResponse } from "@/schemas/auth.schema";
import type { CartItemResponse, CartResponse } from "@/schemas/cart.schema";
import type {
  StorefrontMenuResponse,
  StorefrontProductResponse,
} from "@/schemas/catalog.schema";
import type { PageResponse } from "@/schemas/common.schema";
import type { TenantResponse } from "@/schemas/tenant.schema";

export interface StorefrontSectionEntry {
  id: string;
  name: string;
  count: number;
}

export interface StorefrontThemeProps {
  slug: string;
  tenant: TenantResponse;
  menu: StorefrontMenuResponse;
  isStoreOpen: boolean;
  storeInactive: boolean;
  storeClosed: boolean;
  scheduleText: string | null;
  user: UserProfileResponse | null;
  cart: CartResponse | undefined;
  cartItemsByProductId: Map<string, CartItemResponse>;
  cartUnitsCount: number;
  isMutatingCart: boolean;
  cartFeedbackError: string | null;
  onDismissCartError: () => void;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
  categoryChips: Array<{ id: string; name: string }>;
  sectionEntries: StorefrontSectionEntry[];
  activeSectionId: string;
  isFiltering: boolean;
  isFilteringLoading: boolean;
  isFilteringFetching: boolean;
  isFilterError: boolean;
  filterError: unknown;
  filteredProductsPage: PageResponse<StorefrontProductResponse> | undefined;
  onPageChange: (page: number) => void;
  onClearFilters: () => void;
  onOpenDetail: (product: StorefrontProductResponse) => void;
  onQuickAdd: (product: StorefrontProductResponse) => void;
  onIncrement: (maxStock: number, cartItem: CartItemResponse) => void;
  onDecrement: (cartItem: CartItemResponse) => void;
  onOpenCart: () => void;
  onOpenCheckout: () => void;
  onOpenAuth: () => void;
}
