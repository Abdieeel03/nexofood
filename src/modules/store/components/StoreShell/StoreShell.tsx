"use client";

import React from "react";
import "../../styles/storefront-themes.css";
import {
  StoreThemeProvider,
  useStoreTheme,
} from "../../context/StoreThemeContext";
import { CartDrawer } from "../CartDrawer";
import { CheckoutModal } from "../CheckoutModal";
import { Footer } from "../Footer";
import { Header } from "../Header";
import { ProductDetailDialog } from "../ProductDetailDialog";
import { StoreAuthDialog } from "../StoreAuthDialog";

interface StoreShellProps {
  children: React.ReactNode;
}

const StoreShellFrame: React.FC<StoreShellProps> = ({ children }) => {
  const { activeStyle } = useStoreTheme();

  return (
    <div
      data-store-style={activeStyle}
      className="sf-shell min-h-screen flex flex-col relative overflow-x-clip"
    >
      <Header />

      <main className="flex-1 flex flex-col">{children}</main>

      <Footer />

      <CartDrawer />
      <CheckoutModal />
      <StoreAuthDialog />
      <ProductDetailDialog />
    </div>
  );
};

/**
 * Marco común del storefront directo por slug:
 * proveedor de tema dinámico, cabecera white-label, contenido principal, pie de página y modales.
 */
export const StoreShell: React.FC<StoreShellProps> = ({ children }) => {
  return (
    <StoreThemeProvider>
      <StoreShellFrame>{children}</StoreShellFrame>
    </StoreThemeProvider>
  );
};
