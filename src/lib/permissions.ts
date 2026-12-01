import type { UserProfileResponse } from "@/schemas/auth.schema";
import type { TenantStaffRole, UserSystemRole } from "@/schemas/common.schema";

export function isSuperAdmin(systemRole?: UserSystemRole | null): boolean {
  return systemRole === "SUPERADMIN";
}

export function isTenantOwner(
  staffRole?: TenantStaffRole | null,
  tenantOwnerId?: string | null,
  actorUserId?: string | null
): boolean {
  return (
    staffRole === "OWNER" ||
    Boolean(tenantOwnerId && actorUserId && tenantOwnerId === actorUserId)
  );
}

export function isStaffMember(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return Boolean(staffRole);
}

export function getEffectiveTenantRole(
  profile: Pick<UserProfileResponse, "staffMemberships"> | null | undefined,
  tenantId: string | null | undefined
): TenantStaffRole | null {
  if (!profile || !tenantId) return null;
  const membership = profile.staffMemberships.find(
    (m) => m.tenantId === tenantId
  );
  return membership?.staffRole ?? null;
}

/**
 * Ruta inicial operativa según el rol efectivo dentro del tenant activo.
 */
export function getDefaultRoleHomePath(
  staffRole?: TenantStaffRole | null,
  systemRole?: UserSystemRole | null
): string {
  if (isSuperAdmin(systemRole) && !staffRole) return "/superadmin";
  if (staffRole === "OWNER") return "/dashboard";
  if (staffRole === "ADMIN") return "/orders";
  if (staffRole === "COCINERO") return "/orders/kds";
  if (staffRole === "REPARTIDOR") return "/orders/deliveries";
  if (staffRole === "MESERO") return "/orders";
  return "/dashboard";
}

/**
 * Acceso al panel ejecutivo principal (`/dashboard`, `/dashboard/metrics`, `/dashboard/expenses`).
 * Solo `SUPERADMIN` y `OWNER` (excluye `ADMIN`, `COCINERO`, `REPARTIDOR`).
 */
export function canViewDashboard(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null,
  tenantOwnerId?: string | null,
  actorUserId?: string | null
): boolean {
  void _systemRole;
  return isTenantOwner(staffRole, tenantOwnerId, actorUserId);
}

/**
 * Gestión de gastos y egresos del restaurante (`/tenants/{id}/expenses*`).
 * Solo `OWNER`.
 */
export function canManageExpenses(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null,
  tenantOwnerId?: string | null,
  actorUserId?: string | null
): boolean {
  void _systemRole;
  return isTenantOwner(staffRole, tenantOwnerId, actorUserId);
}

/**
 * Lecturas del catálogo en backoffice (`GET /tenants/{id}/taxes|categories|products|prices`).
 * Solo `OWNER` y `ADMIN`.
 */
export function canViewCatalog(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Mutaciones de catálogo (`POST/PUT/PATCH/DELETE` en impuestos, categorías, productos y precios).
 */
export function canManageCatalog(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Lectura y gestión de equipo/staff (`GET/POST/PATCH/DELETE /tenants/{id}/members`).
 */
export function canManageMembers(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Determina qué roles de staff puede asignar un actor al invitar o cambiar rol.
 * - `SUPERADMIN`: `OWNER`, `ADMIN`, `COCINERO`, `REPARTIDOR`
 * - `OWNER`: `ADMIN`, `COCINERO`, `REPARTIDOR`
 * - `ADMIN`: únicamente `COCINERO`, `REPARTIDOR`
 */
export function canAssignMemberRole(
  actorRole?: TenantStaffRole | null,
  targetRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  if (!targetRole) return false;
  if (actorRole === "OWNER") {
    return targetRole !== "OWNER";
  }
  if (actorRole === "ADMIN") {
    return (
      targetRole === "COCINERO" ||
      targetRole === "REPARTIDOR" ||
      targetRole === "MESERO"
    );
  }
  return false;
}

/**
 * Determina si el actor puede modificar rol o desvincular a un miembro existente.
 * Nadie puede modificar o desvincular al `OWNER`.
 */
export function canModifyMember(
  actorRole: TenantStaffRole | null | undefined,
  memberRole: TenantStaffRole,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  if (memberRole === "OWNER") return false;
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") {
    return (
      memberRole === "COCINERO" ||
      memberRole === "REPARTIDOR" ||
      memberRole === "MESERO"
    );
  }
  return false;
}

/**
 * Gestión de clientes de la tienda (`/admin/tenants/{id}/customers*`).
 */
export function canManageCustomers(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Configuración comercial/geográfica y activación del restaurante (`PUT/PATCH /tenants/{id}`).
 */
export function canManageSettings(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER";
}

/**
 * Conexión y desconexión OAuth de Mercado Pago (`GET /connect`, `DELETE /mercadopago`).
 */
export function canManageMp(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER";
}

/**
 * Consulta de estado de conexión Mercado Pago y auditoría de pagos del tenant.
 */
export function canViewPaymentsAudit(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Consulta general de órdenes del restaurante (`GET /tenants/{id}/orders`).
 * `OWNER`, `ADMIN` y `MESERO` (para `MESERO`, el backend filtra solo `DINE_IN` y `TAKEAWAY`).
 */
export function canViewOrders(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return (
    staffRole === "OWNER" || staffRole === "ADMIN" || staffRole === "MESERO"
  );
}

/**
 * Despacho manual y gestión de cola de repartidores (`/orders/dispatch`).
 * Solo `OWNER` y `ADMIN`.
 */
export function canViewDispatch(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Registro de pedidos en mesa (`POST /tenants/{id}/orders/table`, `/orders/table`).
 * Permitido para `OWNER`, `ADMIN` y `MESERO`.
 */
export function canCreateTableOrder(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return (
    staffRole === "OWNER" || staffRole === "ADMIN" || staffRole === "MESERO"
  );
}

/**
 * Cola de cocina (KDS) `GET /tenants/{id}/kitchen/orders`.
 * Permitido para `OWNER`, `ADMIN` y `COCINERO`.
 */
export function canViewKds(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return (
    staffRole === "OWNER" ||
    staffRole === "ADMIN" ||
    staffRole === "COCINERO"
  );
}

/**
 * Vista de entregas asignadas `GET /tenants/{id}/driver/orders`.
 */
export function canViewDeliveries(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "REPARTIDOR";
}

/**
 * Mapa en vivo de todas las entregas activas `GET /tenants/{id}/tracking/active`.
 */
export function canViewLiveTracking(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Asignación de repartidor `PATCH /tenants/{id}/orders/{id}/assign`.
 */
export function canAssignDriver(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null
): boolean {
  void _systemRole;
  return staffRole === "OWNER" || staffRole === "ADMIN";
}

/**
 * Envío de pings GPS del repartidor `PUT /tenants/{id}/driver/orders/{id}/location`.
 */
export function canSendDriverLocation(
  staffRole?: TenantStaffRole | null,
  _systemRole?: UserSystemRole | null,
  assignedDriverId?: string | null,
  actorUserId?: string | null
): boolean {
  void _systemRole;
  if (staffRole === "OWNER" || staffRole === "ADMIN") {
    return true;
  }
  if (staffRole === "REPARTIDOR") {
    if (!assignedDriverId || !actorUserId) return false;
    return assignedDriverId === actorUserId;
  }
  return false;
}

/**
 * Acceso al panel global de plataforma (`/admin/users`, `/admin/plans`).
 */
export function canAccessGlobalAdmin(
  systemRole?: UserSystemRole | null
): boolean {
  return isSuperAdmin(systemRole);
}
