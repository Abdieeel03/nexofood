"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { formatScheduleRange, getInitials } from "@/lib/format";
import { useStoreTheme } from "../../context/StoreThemeContext";
import { useActiveStoreSlug } from "../../hooks/use-active-store-slug";
import { useTenantBySlugQuery } from "../../queries/use-storefront-catalog-queries";

export const Footer: React.FC = () => {
  const activeSlug = useActiveStoreSlug();
  const { activeStyle } = useStoreTheme();
  const { data: tenant } = useTenantBySlugQuery(activeSlug);

  const brandName = tenant?.name ?? activeSlug ?? "Tienda en Línea";
  const brandInitials = getInitials(brandName);
  const storeHref = activeSlug
    ? `/store/${encodeURIComponent(activeSlug)}`
    : "/";
  const isStoreOpen = tenant
    ? tenant.isActive && tenant.isOpen !== false
    : true;
  const scheduleText = tenant
    ? formatScheduleRange(tenant.openingTime, tenant.closingTime)
    : null;
  const isClassic = activeStyle === "CLASSIC";

  return (
    <footer
      style={{
        backgroundColor: "var(--sf-footer-bg)",
        color: "var(--sf-footer-ink)",
        borderColor: "var(--sf-footer-border)",
      }}
      className="mt-16 border-t pt-10 pb-8"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr] gap-8 pb-8">
          <div className="space-y-3 max-w-md">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={storeHref}
                className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight"
              >
                {tenant?.logoUrl ? (
                  <Image
                    src={tenant.logoUrl}
                    alt=""
                    width={32}
                    height={32}
                    className={`w-8 h-8 object-cover shrink-0 ${
                      isClassic ? "rounded-full" : "rounded-lg"
                    }`}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: "var(--sf-accent)",
                      color: "var(--sf-accent-ink)",
                    }}
                    className={`w-8 h-8 text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      isClassic ? "rounded-full" : "rounded-lg"
                    }`}
                  >
                    {brandInitials}
                  </span>
                )}
                <span className={isClassic ? "sf-font-display" : ""}>
                  {brandName}
                </span>
              </Link>

              {tenant && (
                <Badge
                  variant={isStoreOpen ? "success" : "danger"}
                  size="sm"
                  dot
                >
                  {isStoreOpen ? "Abierto" : "Cerrado"}
                </Badge>
              )}
            </div>

            <p
              style={{ color: "var(--sf-footer-muted)" }}
              className="text-sm leading-relaxed"
            >
              Tienda oficial de {brandName}. Realiza tus pedidos en línea con
              precios actualizados, validación de cobertura y pago seguro.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold">Comensales</h2>
            <ul
              style={{ color: "var(--sf-footer-muted)" }}
              className="space-y-2 text-sm"
            >
              {activeSlug && (
                <>
                  <li>
                    <Link href={storeHref} className="hover:underline">
                      Menú
                    </Link>
                  </li>
                  <li>
                    <Link
                      href={`/store/${encodeURIComponent(activeSlug)}/orders`}
                      className="hover:underline"
                    >
                      Mis pedidos
                    </Link>
                  </li>
                </>
              )}
              <li>
                <Link
                  href={
                    activeSlug
                      ? `/store/${encodeURIComponent(activeSlug)}/account`
                      : "/account"
                  }
                  className="hover:underline"
                >
                  Mi cuenta
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold">Información del local</h2>
            <ul
              style={{ color: "var(--sf-footer-muted)" }}
              className="space-y-2 text-sm"
            >
              {scheduleText && (
                <li className="flex items-center gap-2 tabular-nums">
                  <Icon name="schedule" size={16} className="shrink-0" />
                  <span>{scheduleText}</span>
                </li>
              )}
              {tenant?.address && (
                <li className="flex items-start gap-2">
                  <Icon
                    name="location_on"
                    size={16}
                    className="shrink-0 mt-0.5"
                  />
                  <span>{tenant.address}</span>
                </li>
              )}
              {tenant?.phone && (
                <li className="flex items-center gap-2 tabular-nums">
                  <Icon name="call" size={16} className="shrink-0" />
                  <span>{tenant.phone}</span>
                </li>
              )}
              {!scheduleText && !tenant?.address && !tenant?.phone && (
                <li>Atención y pedidos digitales</li>
              )}
            </ul>
          </div>
        </div>

        <div
          style={{
            borderColor: "var(--sf-footer-border)",
            color: "var(--sf-footer-muted)",
          }}
          className="pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
        >
          <p>
            © {new Date().getFullYear()} {brandName}. Todos los derechos
            reservados.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <LegalLinks className="[&_a]:text-current [&_a:hover]:text-current [&_a:hover]:underline" />
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Icon name="verified_user" size={16} />
              <span>Pago seguro con Mercado Pago</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
