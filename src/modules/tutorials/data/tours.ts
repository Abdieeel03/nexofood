import type { TenantStaffRole } from "@/schemas/common.schema";

export type TutorialTourId =
  | "owner-welcome"
  | "catalog-tour"
  | "settings-tour"
  | "metrics-tour"
  | "admin-welcome"
  | "cook-kds-tour"
  | "driver-deliveries-tour";

export interface TutorialChecklistItem {
  step: string;
  label: string;
  detail: string;
  href: string;
}

export interface TutorialActionLink {
  label: string;
  href: string;
  icon?: string;
  variant?: "primary" | "outline";
}

export interface TutorialStep {
  id: string;
  title: string;
  description: string;
  icon: string;
  anchorSelector?: string;
  bullets?: string[];
  wide?: boolean;
  embedStoreStyleSelector?: boolean;
  checklistItems?: TutorialChecklistItem[];
  actionLinks?: TutorialActionLink[];
}

export interface TutorialTourDefinition {
  id: TutorialTourId;
  title: string;
  routeMatchers: string[];
  exactMatch?: boolean;
  autoRoles: TenantStaffRole[];
  steps: TutorialStep[];
}

export const TUTORIAL_TOURS: TutorialTourDefinition[] = [
  {
    id: "owner-welcome",
    title: "Bienvenida al Panel del Propietario",
    routeMatchers: ["/dashboard"],
    exactMatch: true,
    autoRoles: ["OWNER"],
    steps: [
      {
        id: "checklist",
        title: "Ruta recomendada para lanzar tu tienda",
        description:
          "Sigue estos cuatro pasos en orden para activar tu carta digital, cobrar en línea y medir tus márgenes reales desde el primer día.",
        icon: "checklist",
        wide: true,
        checklistItems: [
          {
            step: "1°",
            label: "Catálogo (IGV → Categorías → Productos)",
            detail:
              "Crea tu impuesto (IGV 18% o Exonerado), arma las categorías y publica tus platos con su costo unitario.",
            href: "/catalog",
          },
          {
            step: "2°",
            label: "Configuración y Mercado Pago",
            detail:
              "Define tu horario, cobertura de reparto en el mapa y conecta Mercado Pago OAuth.",
            href: "/dashboard/settings",
          },
          {
            step: "3°",
            label: "Equipo operativo",
            detail:
              "Invita a tus administradores, cocineros (KDS) y repartidores (GPS).",
            href: "/employees",
          },
          {
            step: "4°",
            label: "Dashboard, Métricas y Gastos",
            detail:
              "Revisa ventas netas sin IGV, utilidad bruta y registra tus gastos operativos.",
            href: "/dashboard/metrics",
          },
        ],
      },
      {
        id: "store-style",
        title: "Elige el estilo visual de tu Storefront",
        description:
          "Selecciona cómo verán tu carta los comensales. El cambio se guarda al instante y puedes abrir una vista previa en vivo.",
        icon: "palette",
        wide: true,
        embedStoreStyleSelector: true,
      },
      {
        id: "next-actions",
        title: "Empieza configurando tu carta o tienda",
        description:
          "Cuando termines, podrás repetir este tutorial en cualquier vista usando el botón Tutorial en la barra superior.",
        icon: "rocket_launch",
        bullets: [
          "Publica al menos un impuesto y una categoría antes de registrar tus platos.",
          "Indica el costo unitario en cada producto para desbloquear análisis de margen en Métricas.",
        ],
        actionLinks: [
          {
            label: "Ir a mi Catálogo",
            href: "/catalog",
            icon: "restaurant_menu",
            variant: "primary",
          },
          {
            label: "Configuración y Pagos",
            href: "/dashboard/settings",
            icon: "settings",
            variant: "outline",
          },
        ],
      },
    ],
  },
  {
    id: "catalog-tour",
    title: "Guía de armado de Catálogo",
    routeMatchers: ["/catalog"],
    autoRoles: ["OWNER", "ADMIN"],
    steps: [
      {
        id: "taxes",
        title: "1° Añade tu Impuesto (IGV 18% o Exonerado)",
        description:
          "Comienza en la pestaña Impuestos registrando IGV (18.00% inclusivo o exclusivo) o Exonerado (0.00%) para que el checkout y tus métricas netas calculen impuestos con precisión.",
        icon: "percent",
        anchorSelector: "#catalog-tab-taxes",
        bullets: [
          "Solo los impuestos activos aparecen disponibles al crear productos.",
          "El IGV inclusivo desglosa el impuesto desde el precio final al cliente.",
        ],
      },
      {
        id: "categories",
        title: "2° Crea tus Categorías de Carta",
        description:
          "Organiza tu menú en secciones claras (ej. Entradas, Fondos, Bebidas, Postres) y ordena su prioridad visual en el storefront.",
        icon: "category",
        anchorSelector: "#catalog-tab-categories",
        bullets: [
          "Usa un orden numérico menor (0, 1, 2) para mostrar primero tus categorías estrella.",
        ],
      },
      {
        id: "products",
        title: "3° Publica tus Productos",
        description:
          "En Productos vincula cada plato con su categoría e impuesto, define precio base, stock disponible y costo unitario para medir tu utilidad bruta.",
        icon: "lunch_dining",
        anchorSelector: "#catalog-tab-products",
        bullets: [
          "El campo Costo unitario (S/) alimenta los reportes de utilidad y margen en el Dashboard.",
          "Luego podrás añadir reglas promocionales por fecha u horario desde Precios y promos.",
        ],
      },
    ],
  },
  {
    id: "settings-tour",
    title: "Configuración y Pagos del Storefront",
    routeMatchers: ["/dashboard/settings"],
    autoRoles: ["OWNER"],
    steps: [
      {
        id: "style",
        title: "Personaliza la plantilla de tu tienda",
        description:
          "Cambia entre los 4 diseños de storefront (Moderno, Minimalista, Corporativo y Clásico) y previsualiza tu carta antes o después de guardar.",
        icon: "palette",
        anchorSelector: "#storefront-style",
      },
      {
        id: "hours",
        title: "Define horario automático y estado abierto",
        description:
          "Configura apertura y cierre (openingTime / closingTime) para que NexoFood abra o cierre tu tienda automáticamente, o usa el interruptor manual isOpen.",
        icon: "schedule",
        anchorSelector: "#settings-schedule-section",
        bullets: [
          "Si estás fuera del rango horario configurado, el servidor mantendrá la tienda cerrada hasta la apertura.",
        ],
      },
      {
        id: "coverage-mp",
        title: "Cobertura en el mapa y Mercado Pago",
        description:
          "Marca tu local en el mapa, ajusta el radio de reparto (deliveryRadiusKm) y conecta tu cuenta de Mercado Pago en la pestaña Pagos para cobrar en línea.",
        icon: "location_on",
        anchorSelector: "#settings-coverage-section",
        actionLinks: [
          {
            label: "Ir a Mercado Pago y Pagos",
            href: "/dashboard/settings/payments",
            icon: "payments",
            variant: "primary",
          },
        ],
      },
    ],
  },
  {
    id: "metrics-tour",
    title: "Métricas Financieras y Gastos",
    routeMatchers: ["/dashboard/metrics", "/dashboard/expenses"],
    autoRoles: ["OWNER"],
    steps: [
      {
        id: "net-sales",
        title: "Ventas netas sin IGV y costo real",
        description:
          "NexoFood separa el IGV recaudado y descuenta el costo unitario de cada plato vendido para mostrarte tu ganancia bruta real.",
        icon: "monitoring",
        bullets: [
          "Asegúrate de registrar el costo unitario en tus productos del Catálogo para ver márgenes exactos.",
        ],
      },
      {
        id: "expenses",
        title: "Registra gastos operativos y tributarios",
        description:
          "En Gastos anota alquiler, planilla, servicios, empaques, marketing o comisiones para calcular tu utilidad operativa y utilidad neta.",
        icon: "account_balance_wallet",
        actionLinks: [
          {
            label: "Ir a Gastos",
            href: "/dashboard/expenses",
            icon: "account_balance_wallet",
            variant: "outline",
          },
        ],
      },
      {
        id: "comparisons",
        title: "Compara meses, años y periodos",
        description:
          "Alterna entre comparaciones mensuales, anuales o rangos de fechas personalizados para detectar variaciones de ventas, costos y rentabilidad por producto.",
        icon: "date_range",
        actionLinks: [
          {
            label: "Ver Métricas",
            href: "/dashboard/metrics",
            icon: "monitoring",
            variant: "primary",
          },
        ],
      },
    ],
  },
  {
    id: "admin-welcome",
    title: "Panel Operativo del Administrador",
    routeMatchers: ["/orders"],
    exactMatch: true,
    autoRoles: ["ADMIN"],
    steps: [
      {
        id: "orders-dispatch",
        title: "Control de pedidos y asignación de reparto",
        description:
          "Desde Pedidos supervisas las órdenes confirmadas, avanzas su flujo operativo y asignas un repartidor disponible cuando el pedido esté listo.",
        icon: "receipt_long",
        bullets: [
          "Solo los pedidos pagados o confirmados entran a cocina (KDS).",
        ],
      },
      {
        id: "catalog-staff",
        title: "Catálogo (IGV → Categorías → Productos) y Equipo",
        description:
          "Mantén tu carta al día en Catálogo siguiendo el orden Impuesto, Categorías y Productos, y coordina a tus cocineros y repartidores desde Equipo.",
        icon: "restaurant_menu",
        actionLinks: [
          {
            label: "Abrir Catálogo",
            href: "/catalog",
            icon: "restaurant_menu",
            variant: "outline",
          },
          {
            label: "Ver Equipo",
            href: "/employees",
            icon: "badge",
            variant: "outline",
          },
        ],
      },
      {
        id: "customers-tracking",
        title: "Clientes y Tracking GPS en vivo",
        description:
          "Consulta el historial y puntos de lealtad de tus clientes o sigue en tiempo real cada entrega activa en el mapa.",
        icon: "location_on",
        actionLinks: [
          {
            label: "Ir a Tracking Vivo",
            href: "/tracking",
            icon: "location_on",
            variant: "primary",
          },
        ],
      },
    ],
  },
  {
    id: "cook-kds-tour",
    title: "Uso de la Pantalla de Cocina (KDS)",
    routeMatchers: ["/orders/kds"],
    autoRoles: ["COCINERO"],
    steps: [
      {
        id: "fifo-queue",
        title: "Cola FIFO pagada (Por iniciar)",
        description:
          "Las comandas confirmadas aparecen en orden de llegada (#1, #2, #3). Pulsa «Iniciar preparación» cuando comiences a cocinar el pedido.",
        icon: "pending_actions",
        anchorSelector: "#kds-pending-section",
        bullets: [
          "Revisa siempre las notas por plato y la nota general resaltadas en ámbar.",
        ],
      },
      {
        id: "delay-alerts",
        title: "Alertas de demora (>15 min y >25 min)",
        description:
          "Cada comanda muestra el tiempo transcurrido en vivo: cambia a advertencia ámbar a los 15 minutos y alerta crítica roja a los 25 minutos.",
        icon: "timer",
        anchorSelector: "#kds-tabs",
        bullets: [
          "Usa los filtros superiores para enfocarte solo en «Por iniciar» o «En preparación».",
        ],
      },
      {
        id: "ready-handoff",
        title: "Marcar listo para entrega",
        description:
          "Al terminar el emplatado, pulsa «Marcar listo para entrega» para avisar inmediatamente al administrador y al repartidor asignado.",
        icon: "check_circle",
        anchorSelector: "#kds-preparing-section",
      },
    ],
  },
  {
    id: "driver-deliveries-tour",
    title: "Guía de Entregas y Ruta GPS",
    routeMatchers: ["/orders/deliveries"],
    autoRoles: ["REPARTIDOR"],
    steps: [
      {
        id: "assigned-orders",
        title: "Entregas asignadas (Listas para recoger)",
        description:
          "Aquí ves únicamente tus pedidos asignados. Filtra por «Listas para recoger» y verifica punto de recojo, teléfono del cliente y dirección.",
        icon: "two_wheeler",
        anchorSelector: "#deliveries-filter-bar",
      },
      {
        id: "start-route",
        title: "Iniciar ruta (En camino)",
        description:
          "Al retirar el pedido del local, pulsa «Iniciar ruta (En camino)» para abrir el mapa de destino y habilitar la transmisión GPS.",
        icon: "directions",
        anchorSelector: "#deliveries-list-container",
      },
      {
        id: "gps-confirm",
        title: "Telemetría GPS en vivo y Confirmar entrega",
        description:
          "Mantén activa la tarjeta de telemetría GPS durante el trayecto para compartir tu ubicación en vivo y pulsa «Confirmar entrega» al entregar al comensal.",
        icon: "my_location",
        anchorSelector: "#deliveries-list-container",
        bullets: [
          "Confirmar la entrega detiene el seguimiento GPS y acredita puntos de lealtad al cliente.",
        ],
      },
    ],
  },
];

export function matchTourForRoute(pathname: string | null): TutorialTourDefinition | null {
  if (!pathname) return null;
  for (const tour of TUTORIAL_TOURS) {
    if (tour.exactMatch) {
      if (tour.routeMatchers.includes(pathname)) {
        return tour;
      }
    } else {
      if (
        tour.routeMatchers.some(
          (matcher) => pathname === matcher || pathname.startsWith(`${matcher}/`)
        )
      ) {
        return tour;
      }
    }
  }
  return null;
}

export function getTutorialStorageKey(
  userId: string,
  tenantId: string | null | undefined,
  tourId: TutorialTourId
): string {
  return `nexofood_tutorial_v1:${userId}:${tenantId ?? "global"}:${tourId}`;
}
