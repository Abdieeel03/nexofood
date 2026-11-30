"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { getEffectiveTenantRole } from "@/lib/permissions";
import { storeKeys } from "@/modules/store/queries/keys";
import {
  userProfileResponseSchema,
  type UserProfileResponse,
} from "@/schemas/auth.schema";
import type {
  TenantStaffRole,
  UserSystemRole,
} from "@/schemas/common.schema";
import {
  tenantResponseSchema,
  type TenantResponse,
} from "@/schemas/tenant.schema";

export const ACTIVE_TENANT_STORAGE_KEY = "nexofood_active_tenant_id";
export const WORKSPACE_CONFIRMED_KEY = "nexofood_workspace_confirmed";

export interface SessionTenantContextValue {
  user: UserProfileResponse;
  activeTenant: TenantResponse | null;
  activeRole: TenantStaffRole | null; // derived from user.staffMemberships matching activeTenant?.id
  systemRole: UserSystemRole; // user.systemRole
  isLoadingTenant: boolean;
  hasConfirmedWorkspace: boolean;
  switchTenant: (tenantId: string) => Promise<void>; // calls GET /tenants/{id}
  refreshTenant: () => Promise<void>;
  refreshUser: () => Promise<void>; // calls GET /auth/me
  setActiveTenant: (tenant: TenantResponse | null) => void;
  clearWorkspaceSelection: () => void;
  clearSession: () => void;
}

const SessionTenantContext = createContext<SessionTenantContextValue | null>(
  null
);

export interface SessionTenantProviderProps {
  initialUser: UserProfileResponse;
  initialTenant: TenantResponse | null;
  children: React.ReactNode;
}

function readStoredTenantId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(ACTIVE_TENANT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredTenantId(tenantId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (tenantId) {
      window.sessionStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, tenantId);
    } else {
      window.sessionStorage.removeItem(ACTIVE_TENANT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function readWorkspaceConfirmed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(WORKSPACE_CONFIRMED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeWorkspaceConfirmed(confirmed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (confirmed) {
      window.sessionStorage.setItem(WORKSPACE_CONFIRMED_KEY, "1");
    } else {
      window.sessionStorage.removeItem(WORKSPACE_CONFIRMED_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function SessionTenantProvider({
  initialUser,
  initialTenant,
  children,
}: SessionTenantProviderProps) {
  const queryClient = useQueryClient();
  const isMultiTenantInitial = initialUser.staffMemberships.length > 1;
  const [prevInitialUser, setPrevInitialUser] = useState(initialUser);
  const [prevInitialTenant, setPrevInitialTenant] = useState(initialTenant);
  const [user, setUser] = useState<UserProfileResponse>(initialUser);
  const userRef = useRef<UserProfileResponse>(initialUser);
  const [activeTenantState, setActiveTenantState] =
    useState<TenantResponse | null>(
      isMultiTenantInitial ? null : initialTenant
    );
  const [hasConfirmedWorkspaceState, setHasConfirmedWorkspaceState] =
    useState<boolean>(!isMultiTenantInitial);
  const [isLoadingTenant, setIsLoadingTenant] =
    useState<boolean>(isMultiTenantInitial);

  // Mantener sincronizada la sesión del panel con la caché de React Query del storefront
  useEffect(() => {
    userRef.current = user;
    queryClient.setQueryData(storeKeys.me, user);
  }, [queryClient, user]);

  if (initialUser !== prevInitialUser) {
    setPrevInitialUser(initialUser);
    setUser(initialUser);
  }

  if (initialTenant !== prevInitialTenant) {
    setPrevInitialTenant(initialTenant);
    if (initialUser.staffMemberships.length <= 1) {
      setActiveTenantState(initialTenant);
      setHasConfirmedWorkspaceState(true);
    }
  }

  const setActiveTenant = useCallback((tenant: TenantResponse | null) => {
    setActiveTenantState(tenant);
    writeStoredTenantId(tenant?.id ?? null);
    if (tenant) {
      writeWorkspaceConfirmed(true);
      setHasConfirmedWorkspaceState(true);
    } else {
      writeWorkspaceConfirmed(false);
      setHasConfirmedWorkspaceState(false);
    }
  }, []);

  const clearWorkspaceSelection = useCallback(() => {
    writeStoredTenantId(null);
    writeWorkspaceConfirmed(false);
    setActiveTenantState(null);
    setHasConfirmedWorkspaceState(false);
  }, []);

  const clearSession = useCallback(() => {
    writeStoredTenantId(null);
    writeWorkspaceConfirmed(false);
    setActiveTenantState(null);
    setHasConfirmedWorkspaceState(false);
  }, []);

  const switchTenant = useCallback(async (tenantId: string) => {
    const isMember = userRef.current.staffMemberships.some(
      (m) => m.tenantId === tenantId
    );
    if (!isMember) return;
    setIsLoadingTenant(true);
    try {
      const tenant = await apiClient.get<TenantResponse>(
        `/tenants/${encodeURIComponent(tenantId)}`,
        { schema: tenantResponseSchema }
      );
      setActiveTenantState(tenant);
      writeStoredTenantId(tenant.id);
      writeWorkspaceConfirmed(true);
      setHasConfirmedWorkspaceState(true);
    } finally {
      setIsLoadingTenant(false);
    }
  }, []);

  const refreshTenant = useCallback(async () => {
    const currentUser = userRef.current;
    if (
      currentUser.systemRole === "SUPERADMIN" &&
      currentUser.staffMemberships.length === 0
    ) {
      setActiveTenantState(null);
      writeStoredTenantId(null);
      return;
    }

    const currentId = activeTenantState?.id;
    if (currentUser.staffMemberships.length > 1 && !currentId) {
      return;
    }

    setIsLoadingTenant(true);
    try {
      if (currentId) {
        const tenant = await apiClient.get<TenantResponse>(
          `/tenants/${encodeURIComponent(currentId)}`,
          { schema: tenantResponseSchema }
        );
        setActiveTenantState(tenant);
        writeStoredTenantId(tenant.id);
        return;
      }

      try {
        const tenant = await apiClient.get<TenantResponse>("/tenants/me", {
          schema: tenantResponseSchema,
        });
        setActiveTenantState(tenant);
        writeStoredTenantId(tenant.id);
      } catch (err) {
        if (
          err &&
          typeof err === "object" &&
          "status" in err &&
          (err as { status: number }).status === 404
        ) {
          setActiveTenantState(null);
          writeStoredTenantId(null);
          return;
        }
        throw err;
      }
    } finally {
      setIsLoadingTenant(false);
    }
  }, [activeTenantState?.id]);

  const refreshUser = useCallback(async () => {
    const profile = await apiClient.get<UserProfileResponse>("/auth/me", {
      schema: userProfileResponseSchema,
    });
    userRef.current = profile;
    setUser(profile);
  }, []);

  // Restaura selección previa en sessionStorage si fue confirmada explícitamente
  useEffect(() => {
    let cancelled = false;

    const restoreStoredTenant = async () => {
      await Promise.resolve();
      if (cancelled) return;

      const isMultiTenant = initialUser.staffMemberships.length > 1;
      const storedId = readStoredTenantId();

      if (isMultiTenant) {
        const isConfirmed = readWorkspaceConfirmed();
        const isMember = Boolean(
          storedId &&
            initialUser.staffMemberships.some((m) => m.tenantId === storedId)
        );

        if (!isConfirmed || !storedId || !isMember) {
          writeStoredTenantId(null);
          writeWorkspaceConfirmed(false);
          setActiveTenantState(null);
          setHasConfirmedWorkspaceState(false);
          setIsLoadingTenant(false);
          return;
        }

        if (storedId === initialTenant?.id && initialTenant) {
          setActiveTenantState(initialTenant);
          setHasConfirmedWorkspaceState(true);
          setIsLoadingTenant(false);
          return;
        }

        setIsLoadingTenant(true);
        try {
          const tenant = await apiClient.get<TenantResponse>(
            `/tenants/${encodeURIComponent(storedId)}`,
            { schema: tenantResponseSchema }
          );
          if (!cancelled) {
            setActiveTenantState(tenant);
            setHasConfirmedWorkspaceState(true);
          }
        } catch {
          if (!cancelled) {
            writeStoredTenantId(null);
            writeWorkspaceConfirmed(false);
            setActiveTenantState(null);
            setHasConfirmedWorkspaceState(false);
          }
        } finally {
          if (!cancelled) {
            setIsLoadingTenant(false);
          }
        }
        return;
      }

      // Usuario con 0 o 1 restaurante: conserva comportamiento directo
      setHasConfirmedWorkspaceState(true);

      if (!storedId) {
        if (initialTenant?.id) {
          writeStoredTenantId(initialTenant.id);
        }
        setIsLoadingTenant(false);
        return;
      }

      if (storedId === initialTenant?.id) {
        setIsLoadingTenant(false);
        return;
      }

      const isMember = initialUser.staffMemberships.some(
        (m) => m.tenantId === storedId
      );

      if (!isMember) {
        writeStoredTenantId(initialTenant?.id ?? null);
        setIsLoadingTenant(false);
        return;
      }

      setIsLoadingTenant(true);
      try {
        const tenant = await apiClient.get<TenantResponse>(
          `/tenants/${encodeURIComponent(storedId)}`,
          { schema: tenantResponseSchema }
        );
        if (!cancelled) {
          setActiveTenantState(tenant);
        }
      } catch {
        if (!cancelled) {
          writeStoredTenantId(initialTenant?.id ?? null);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingTenant(false);
        }
      }
    };

    void restoreStoredTenant();

    return () => {
      cancelled = true;
    };
  }, [initialTenant, initialUser.staffMemberships, initialUser.systemRole]);

  const activeRole = useMemo(
    () => getEffectiveTenantRole(user, activeTenantState?.id),
    [user, activeTenantState?.id]
  );

  const hasConfirmedWorkspace =
    user.staffMemberships.length <= 1 ? true : hasConfirmedWorkspaceState;

  const value = useMemo<SessionTenantContextValue>(
    () => ({
      user,
      activeTenant: activeTenantState,
      activeRole,
      systemRole: user.systemRole,
      isLoadingTenant,
      hasConfirmedWorkspace,
      switchTenant,
      refreshTenant,
      refreshUser,
      setActiveTenant,
      clearWorkspaceSelection,
      clearSession,
    }),
    [
      user,
      activeTenantState,
      activeRole,
      isLoadingTenant,
      hasConfirmedWorkspace,
      switchTenant,
      refreshTenant,
      refreshUser,
      setActiveTenant,
      clearWorkspaceSelection,
      clearSession,
    ]
  );

  return (
    <SessionTenantContext.Provider value={value}>
      {children}
    </SessionTenantContext.Provider>
  );
}

export function useSessionTenant(): SessionTenantContextValue {
  const ctx = useContext(SessionTenantContext);
  if (!ctx) {
    throw new Error(
      "useSessionTenant debe utilizarse dentro de un SessionTenantProvider."
    );
  }
  return ctx;
}
