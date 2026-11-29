"use client";

import React, {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  storefrontStyleEnum,
  type StorefrontStyle,
} from "@/schemas/common.schema";
import { useActiveStoreSlug } from "../hooks/use-active-store-slug";
import { useTenantBySlugQuery } from "../queries/use-storefront-catalog-queries";

interface MenuStyleOverride {
  slug: string;
  style: StorefrontStyle;
}

interface StoreThemeContextValue {
  activeStyle: StorefrontStyle;
  isPreviewMode: boolean;
  setMenuStyleForSlug: (slug: string, style: StorefrontStyle | null) => void;
}

const StoreThemeContext = createContext<StoreThemeContextValue>({
  activeStyle: "MODERN",
  isPreviewMode: false,
  setMenuStyleForSlug: () => {},
});

function PreviewStyleWatcher({
  onPreviewChange,
}: {
  onPreviewChange: (style: StorefrontStyle | null) => void;
}) {
  const searchParams = useSearchParams();
  const raw = searchParams.get("previewStyle");
  const parsed = raw
    ? storefrontStyleEnum.safeParse(raw.trim().toUpperCase())
    : null;
  const validStyle = parsed?.success ? parsed.data : null;

  useEffect(() => {
    onPreviewChange(validStyle);
  }, [validStyle, onPreviewChange]);

  return null;
}

export function StoreThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const activeSlug = useActiveStoreSlug();
  const { data: tenant } = useTenantBySlugQuery(activeSlug);

  const [previewStyle, setPreviewStyle] = useState<StorefrontStyle | null>(
    null
  );
  const [menuOverride, setMenuOverride] = useState<MenuStyleOverride | null>(
    null
  );

  const setMenuStyleForSlug = useCallback(
    (slug: string, style: StorefrontStyle | null) => {
      if (!style) {
        setMenuOverride((prev) => (prev?.slug === slug ? null : prev));
        return;
      }
      setMenuOverride((prev) =>
        prev?.slug === slug && prev.style === style ? prev : { slug, style }
      );
    },
    []
  );

  const menuStyle =
    menuOverride && activeSlug && menuOverride.slug === activeSlug
      ? menuOverride.style
      : null;

  const activeStyle: StorefrontStyle =
    previewStyle ?? menuStyle ?? tenant?.storefrontStyle ?? "MODERN";

  const value = useMemo<StoreThemeContextValue>(
    () => ({
      activeStyle,
      isPreviewMode: previewStyle !== null,
      setMenuStyleForSlug,
    }),
    [activeStyle, previewStyle, setMenuStyleForSlug]
  );

  return (
    <StoreThemeContext.Provider value={value}>
      <Suspense fallback={null}>
        <PreviewStyleWatcher onPreviewChange={setPreviewStyle} />
      </Suspense>
      {children}
    </StoreThemeContext.Provider>
  );
}

export function useStoreTheme() {
  return useContext(StoreThemeContext);
}
