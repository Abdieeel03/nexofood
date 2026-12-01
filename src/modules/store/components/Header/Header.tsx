"use client";

import React, {
  useId,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "@/components/ui/Icon";
import { logoutAction } from "@/lib/auth-actions";
import { formatCurrencyPEN } from "@/lib/format";
import { buildStoreHref } from "@/lib/store-url";
import { NotificationBell } from "@/modules/notifications";
import { useStoreUi } from "@/stores/store-ui.store";
import { useActiveStoreSlug } from "../../hooks/use-active-store-slug";
import { storeKeys } from "../../queries/keys";
import { useStoreMeQuery } from "../../queries/use-store-auth-query";
import { useStoreCartQuery } from "../../queries/use-store-cart-query";
import { useTenantBySlugQuery } from "../../queries/use-storefront-catalog-queries";
import { SideMenu } from "./components/SideMenu";
import { UserMenu } from "./components/UserMenu";

const emptySubscribe = () => () => {};

export const Header: React.FC = () => {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const activeSlug = useActiveStoreSlug();
  const openCart = useStoreUi((s) => s.openCart);
  const openAuthDialog = useStoreUi((s) => s.openAuthDialog);
  const openShareDialog = useStoreUi((s) => s.openShareDialog);

  const hasMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLoggingOut, startLogoutTransition] = useTransition();
  const sideMenuId = useId();

  const { data: rawUser, isLoading: rawIsMeLoading } = useStoreMeQuery();
  const { data: rawTenant } = useTenantBySlugQuery(activeSlug);
  const { data: rawCart } = useStoreCartQuery(activeSlug, Boolean(rawUser));

  const user = hasMounted ? rawUser : undefined;
  const isMeLoading = hasMounted ? rawIsMeLoading : true;
  const tenant = hasMounted ? rawTenant : undefined;
  const cart = hasMounted ? rawCart : undefined;

  const cartCount =
    user && activeSlug && cart
      ? cart.items.reduce((sum, item) => sum + item.quantity, 0)
      : 0;

  const storeBaseHref = activeSlug
    ? hasMounted
      ? buildStoreHref(activeSlug)
      : `/store/${encodeURIComponent(activeSlug)}`
    : "/";
  const ordersHref = activeSlug
    ? hasMounted
      ? buildStoreHref(activeSlug, "/orders")
      : `/store/${encodeURIComponent(activeSlug)}/orders`
    : "/orders";
  const accountHref = activeSlug
    ? hasMounted
      ? buildStoreHref(activeSlug, "/account")
      : `/store/${encodeURIComponent(activeSlug)}/account`
    : "/account";

  const isMenuRoute = activeSlug ? pathname === storeBaseHref : false;
  const isOrdersRoute = activeSlug ? pathname.startsWith(ordersHref) : false;
  const isAccountRoute = activeSlug ? pathname.startsWith(accountHref) : false;

  const isStoreOpen = tenant
    ? tenant.isActive && tenant.isOpen !== false
    : undefined;

  const handleLogout = () => {
    const redirectTo = activeSlug ? storeBaseHref : "/";
    startLogoutTransition(async () => {
      queryClient.setQueryData(storeKeys.me, null);
      queryClient.removeQueries({ queryKey: ["store"] });
      queryClient.removeQueries({ queryKey: storeKeys.addresses });
      await logoutAction(redirectTo);
    });
  };

  return (
    <>
      <SideMenu
        id={sideMenuId}
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        user={user ?? null}
        tenant={tenant ?? null}
        activeSlug={activeSlug}
        isLoggingOut={isLoggingOut}
        onOpenAuth={() => {
          if (activeSlug) openAuthDialog(activeSlug, "login");
        }}
        onOpenShare={openShareDialog}
        onLogout={handleLogout}
      />

      <header className="sticky top-0 z-40 bg-surface-card/95 backdrop-blur-md border-b border-outline-variant/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label="Abrir menú de navegación"
              aria-expanded={isMenuOpen}
              aria-controls={sideMenuId}
              className="lg:hidden p-2 -ml-1 rounded-xl text-on-surface hover:bg-surface-container hover:text-primary transition-colors cursor-pointer"
            >
              <Icon name="menu" size={24} />
            </button>

            <Link
              href={storeBaseHref}
              className="flex items-center gap-2.5 min-w-0 group"
            >
              {activeSlug && tenant ? (
                <>
                  <span className="w-9 h-9 rounded-xl bg-mint-subtle border border-outline-variant/60 overflow-hidden flex items-center justify-center shrink-0">
                    {tenant.logoUrl ? (
                      <Image
                        src={tenant.logoUrl}
                        alt={tenant.name}
                        width={36}
                        height={36}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-extrabold text-primary">
                        {tenant.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-base sm:text-lg font-extrabold text-on-surface tracking-tight truncate max-w-[180px] sm:max-w-[260px] group-hover:text-primary transition-colors">
                      {tenant.name}
                    </span>
                    {isStoreOpen !== undefined && (
                      <span
                        className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          isStoreOpen
                            ? "bg-mint-subtle text-primary"
                            : "bg-error-container text-on-error-container"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isStoreOpen ? "bg-primary-container" : "bg-error"
                          }`}
                        />
                        {isStoreOpen ? "Abierto" : "Cerrado"}
                      </span>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <Image
                    src="/images/nexofood-logo.png"
                    alt=""
                    width={30}
                    height={30}
                    className="w-7 h-7 rounded-lg object-contain shrink-0"
                  />
                  <span className="text-lg font-extrabold text-primary tracking-tight">
                    NexoFood
                  </span>
                </>
              )}
            </Link>

            {activeSlug && (
              <nav
                aria-label="Navegación de la tienda"
                className="hidden lg:flex items-center gap-1 ml-4 pl-4 border-l border-outline-variant/50"
              >
                <Link
                  href={storeBaseHref}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-bold transition-colors ${
                    isMenuRoute
                      ? "bg-mint-subtle text-primary"
                      : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
                  }`}
                >
                  Carta
                </Link>
                {user && (
                  <>
                    <Link
                      href={ordersHref}
                      className={`px-3.5 py-1.5 rounded-full text-sm font-bold transition-colors ${
                        isOrdersRoute
                          ? "bg-mint-subtle text-primary"
                          : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
                      }`}
                    >
                      Mis pedidos
                    </Link>
                    <Link
                      href={accountHref}
                      className={`px-3.5 py-1.5 rounded-full text-sm font-bold transition-colors ${
                        isAccountRoute
                          ? "bg-mint-subtle text-primary"
                          : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
                      }`}
                    >
                      Mi cuenta
                    </Link>
                  </>
                )}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {isMeLoading ? (
              <div
                aria-hidden="true"
                className="h-9 w-28 rounded-full bg-surface-container animate-pulse"
              />
            ) : user ? (
              <>
                <NotificationBell centerHref={accountHref} />
                <UserMenu
                  user={user}
                  activeSlug={activeSlug}
                  isLoggingOut={isLoggingOut}
                  onLogout={handleLogout}
                />
              </>
            ) : activeSlug ? (
              <button
                type="button"
                onClick={() => openAuthDialog(activeSlug, "login")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-on-primary text-sm font-bold hover:bg-on-primary-fixed-variant transition-colors cursor-pointer"
              >
                <Icon name="login" size={18} />
                <span>Ingresar</span>
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-outline-variant bg-surface-card text-sm font-bold text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                <Icon name="login" size={18} />
                <span>Ingresar</span>
              </Link>
            )}

            {activeSlug && (
              <>
                <button
                  type="button"
                  onClick={openShareDialog}
                  aria-label="Compartir local"
                  title="Compartir local"
                  className="inline-flex items-center justify-center gap-1.5 h-10 w-10 sm:w-auto sm:px-3.5 rounded-full border border-outline-variant/70 bg-surface-card text-sm font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-mint-subtle/50 transition-colors cursor-pointer shrink-0"
                >
                  <Icon name="share" size={18} className="text-primary shrink-0" />
                  <span className="hidden md:inline">Compartir</span>
                </button>
                <button
                  type="button"
                  onClick={openCart}
                aria-label={
                  cartCount > 0
                    ? `Abrir carrito, ${cartCount} productos`
                    : "Abrir carrito"
                }
                className={`relative inline-flex items-center justify-center gap-2 h-10 rounded-full transition-colors cursor-pointer ${
                  cartCount > 0
                    ? "px-3.5 bg-secondary-container text-on-secondary hover:bg-secondary-accent shadow-level-1"
                    : "w-10 border border-outline-variant/70 bg-surface-card text-on-surface hover:border-primary hover:bg-mint-subtle/50"
                }`}
              >
                <Icon name="shopping_cart" size={20} />
                {cartCount > 0 && (
                  <>
                    <span className="text-xs font-extrabold tabular-nums">
                      {cartCount}
                    </span>
                    {cart && (
                      <span className="hidden md:inline text-xs font-extrabold tabular-nums border-l border-white/30 pl-2">
                        {formatCurrencyPEN(cart.total)}
                      </span>
                    )}
                  </>
                )}
              </button>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
};
