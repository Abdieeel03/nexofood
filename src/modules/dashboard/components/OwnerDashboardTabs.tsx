"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";

interface OwnerTabItem {
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
}

const OWNER_TABS: OwnerTabItem[] = [
  {
    href: "/dashboard",
    label: "Resumen Ejecutivo",
    icon: "dashboard",
    exact: true,
  },
  {
    href: "/dashboard/metrics",
    label: "Métricas y Comparativas",
    icon: "monitoring",
  },
  {
    href: "/dashboard/expenses",
    label: "Gastos y Egresos",
    icon: "account_balance_wallet",
  },
];

export function OwnerDashboardTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación del panel de propietario"
      className="flex flex-wrap items-center gap-2 border-b border-outline-variant/60 pb-3"
    >
      {OWNER_TABS.map((tab) => {
        const isActive = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={[
              "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap",
              isActive
                ? "bg-primary text-on-primary shadow-level-1"
                : "bg-surface-card text-on-surface-variant border border-outline-variant/70 hover:bg-surface-container-low hover:text-on-surface",
            ].join(" ")}
          >
            <Icon name={tab.icon} size={18} />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
