"use client";

import React, { useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { formatScheduleRange } from "@/lib/format";
import { buildStoreHref } from "@/lib/store-url";
import { useActiveStoreSlug } from "../../hooks/use-active-store-slug";
import { useTenantBySlugQuery } from "../../queries/use-storefront-catalog-queries";

const emptySubscribe = () => () => {};

export const Footer: React.FC = () => {
  const activeSlug = useActiveStoreSlug();
  const hasMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const { data: rawTenant } = useTenantBySlugQuery(activeSlug);
  const tenant = hasMounted ? rawTenant : undefined;

  const scheduleText = tenant
    ? formatScheduleRange(tenant.openingTime, tenant.closingTime)
    : null;
  const storeName = tenant?.name ?? "NexoFood";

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

  return (
    <footer className="mt-16 bg-surface-container-low border-t border-outline-variant/50 pt-10 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr] gap-8 pb-8">
          <div className="space-y-3 max-w-md">
            <Link
              href={storeBaseHref}
              className="inline-flex items-center gap-2.5 text-lg font-extrabold text-on-surface tracking-tight"
            >
              {activeSlug && tenant ? (
                <>
                  <span className="w-8 h-8 rounded-xl bg-surface-card border border-outline-variant/60 overflow-hidden flex items-center justify-center shrink-0">
                    {tenant.logoUrl ? (
                      <Image
                        src={tenant.logoUrl}
                        alt={tenant.name}
                        width={32}
                        height={32}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-extrabold text-primary">
                        {tenant.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span>{tenant.name}</span>
                </>
              ) : (
                <>
                  <Image
                    src="/images/nexofood-logo.png"
                    alt=""
                    width={28}
                    height={28}
                    className="w-7 h-7 rounded-lg object-contain shrink-0"
                  />
                  <span className="text-primary">NexoFood</span>
                </>
              )}
            </Link>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {activeSlug && tenant
                ? `Haz tu pedido directo en ${tenant.name} con precios actualizados, seguimiento en vivo y pago seguro en línea.`
                : "Plataforma directa para pedir de tu restaurante favorito con cobertura y pagos seguros."}
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-on-surface">Explorar</h2>
            <ul className="space-y-2 text-sm text-on-surface-variant">
              {activeSlug && (
                <>
                  <li>
                    <Link
                      href={storeBaseHref}
                      className="hover:text-primary transition-colors"
                    >
                      Carta del restaurante
                    </Link>
                  </li>
                  <li>
                    <Link
                      href={ordersHref}
                      className="hover:text-primary transition-colors"
                    >
                      Mis pedidos
                    </Link>
                  </li>
                </>
              )}
              <li>
                <Link
                  href={accountHref}
                  className="hover:text-primary transition-colors"
                >
                  Mi cuenta y direcciones
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold text-on-surface">
              Información del local
            </h2>
            <ul className="space-y-2 text-sm text-on-surface-variant">
              {scheduleText && (
                <li className="flex items-center gap-2">
                  <Icon
                    name="schedule"
                    size={16}
                    className="text-primary shrink-0"
                  />
                  <span className="tabular-nums">{scheduleText}</span>
                </li>
              )}
              {tenant?.address && (
                <li className="flex items-start gap-2">
                  <Icon
                    name="location_on"
                    size={16}
                    className="text-primary shrink-0 mt-0.5"
                  />
                  <span>{tenant.address}</span>
                </li>
              )}
              {tenant?.phone && (
                <li className="flex items-center gap-2">
                  <Icon
                    name="call"
                    size={16}
                    className="text-primary shrink-0"
                  />
                  <span className="tabular-nums">{tenant.phone}</span>
                </li>
              )}
              {!scheduleText && !tenant?.address && !tenant?.phone && (
                <li>Pedidos online con retiro o delivery</li>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-outline-variant/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-on-surface-variant">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p>© 2026 {storeName}.</p>
            <span aria-hidden="true">·</span>
            <Link
              href="/"
              className="hover:text-primary transition-colors font-medium"
            >
              Impulsado por NexoFood
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <LegalLinks />
            <span className="inline-flex items-center gap-1.5">
              <Icon name="lock" size={16} className="text-primary" />
              <span>Checkout Mercado Pago</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
