"use client";

import React from "react";
import { Icon } from "@/components/ui/Icon";

export interface NavigationLinksButtonProps {
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  className?: string;
}

function isValidCoord(val?: number | null): val is number {
  return typeof val === "number" && Number.isFinite(val);
}

/**
 * Botón/grupo de enlaces reutilizable para abrir la navegación hacia el destino
 * en Google Maps o Waze usando coordenadas GPS o la dirección textual como respaldo.
 */
export function NavigationLinksButton({
  latitude,
  longitude,
  address,
  className = "",
}: NavigationLinksButtonProps) {
  const hasCoords = isValidCoord(latitude) && isValidCoord(longitude);
  const trimmedAddress = address?.trim() ?? "";

  if (!hasCoords && !trimmedAddress) {
    return null;
  }

  const googleMapsUrl = hasCoords
    ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(trimmedAddress)}&travelmode=driving`;

  const wazeUrl = hasCoords
    ? `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(trimmedAddress)}&navigate=yes`;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${className}`.trim()}
      aria-label="Navegar (Maps / Waze)"
    >
      <span className="inline-flex items-center gap-1 text-xs font-bold text-on-surface-variant">
        <Icon name="navigation" size={14} className="text-primary" />
        <span>Navegar (Maps / Waze):</span>
      </span>

      <a
        href={googleMapsUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-bold text-primary hover:border-primary hover:bg-surface-container-low transition-colors"
      >
        <Icon name="directions" size={14} />
        <span>Google Maps</span>
        <Icon name="open_in_new" size={12} />
      </a>

      <a
        href={wazeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-lg border border-outline-variant bg-surface-card px-2.5 py-1 text-xs font-bold text-on-surface hover:border-primary hover:text-primary hover:bg-surface-container-low transition-colors"
      >
        <Icon name="alt_route" size={14} />
        <span>Waze</span>
        <Icon name="open_in_new" size={12} />
      </a>
    </div>
  );
}
