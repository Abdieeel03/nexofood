"use client";

import React, { useSyncExternalStore } from "react";
import { ShareStoreDialog } from "@/components/ui/ShareStoreDialog";
import { useStoreUi } from "@/stores/store-ui.store";
import { useActiveStoreSlug } from "../../hooks/use-active-store-slug";
import { useTenantBySlugQuery } from "../../queries/use-storefront-catalog-queries";

const emptySubscribe = () => () => {};

export const StoreShareDialog: React.FC = () => {
  const activeSlug = useActiveStoreSlug();
  const isOpen = useStoreUi((s) => s.isShareDialogOpen);
  const closeShareDialog = useStoreUi((s) => s.closeShareDialog);
  const hasMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const { data: rawTenant } = useTenantBySlugQuery(activeSlug);
  const tenant = hasMounted ? rawTenant : undefined;

  const storeSlug = tenant?.slug ?? activeSlug ?? "";
  if (!storeSlug) {
    return null;
  }

  return (
    <ShareStoreDialog
      open={isOpen}
      onClose={closeShareDialog}
      storeName={tenant?.name ?? storeSlug}
      storeSlug={storeSlug}
    />
  );
};
