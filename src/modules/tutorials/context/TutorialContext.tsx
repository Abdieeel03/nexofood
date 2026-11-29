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
import { usePathname } from "next/navigation";
import { isSuperAdmin, isTenantOwner } from "@/lib/permissions";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import type { TenantStaffRole } from "@/schemas/common.schema";
import {
  TUTORIAL_TOURS,
  getTutorialStorageKey,
  matchTourForRoute,
  type TutorialTourDefinition,
  type TutorialTourId,
} from "../data/tours";
import { TutorialPopover } from "../components/TutorialPopover";

export interface TutorialContextValue {
  availableTour: TutorialTourDefinition | null;
  activeTour: TutorialTourDefinition | null;
  currentStepIndex: number;
  isOpen: boolean;
  openTour: (tourId?: TutorialTourId, triggerEl?: HTMLElement | null) => void;
  closeTour: (persistDismiss?: boolean) => void;
  completeTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  goToStep: (index: number) => void;
}

const TutorialContext = createContext<TutorialContextValue | null>(null);

function readStorageFlag(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageFlag(key: string, value: "completed" | "dismissed"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function canViewTourForRoute(
  tourId: TutorialTourId,
  isOwnerOrSuper: boolean,
  activeRole: TenantStaffRole | null
): boolean {
  switch (tourId) {
    case "owner-welcome":
    case "settings-tour":
    case "metrics-tour":
      return isOwnerOrSuper;
    case "catalog-tour":
    case "admin-welcome":
      return isOwnerOrSuper || activeRole === "ADMIN";
    case "cook-kds-tour":
      return isOwnerOrSuper || activeRole === "ADMIN" || activeRole === "COCINERO";
    case "driver-deliveries-tour":
      return (
        isOwnerOrSuper || activeRole === "ADMIN" || activeRole === "REPARTIDOR"
      );
    default:
      return false;
  }
}

export function TutorialProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, activeTenant, activeRole, systemRole } = useSessionTenant();

  const [activeTour, setActiveTour] = useState<TutorialTourDefinition | null>(
    null
  );
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [openedManually, setOpenedManually] = useState(false);
  const restoreFocusElRef = useRef<HTMLElement | null>(null);
  const autoCheckedKeyRef = useRef<string | null>(null);

  const isOwner = Boolean(
    activeTenant &&
      (isTenantOwner(activeRole, activeTenant.ownerId, user.id) ||
        isSuperAdmin(systemRole))
  );

  const availableTour = useMemo(() => {
    if (!activeTenant) return null;
    const matched = matchTourForRoute(pathname);
    if (!matched) return null;
    if (!canViewTourForRoute(matched.id, isOwner, activeRole)) return null;
    return matched;
  }, [activeTenant, pathname, isOwner, activeRole]);

  const [prevAvailableTourId, setPrevAvailableTourId] =
    useState<TutorialTourId | null>(availableTour?.id ?? null);
  const currentAvailableTourId = availableTour?.id ?? null;

  // Cierra el tour al navegar a una ruta diferente sin setState en efecto
  if (currentAvailableTourId !== prevAvailableTourId) {
    setPrevAvailableTourId(currentAvailableTourId);
    if (activeTour && currentAvailableTourId !== activeTour.id) {
      setIsOpen(false);
      setActiveTour(null);
      setCurrentStepIndex(0);
    }
  }

  // Auto-apertura para cuentas nuevas en su primera visita según rol y vista
  useEffect(() => {
    if (!availableTour || !activeTenant) return;

    const autoRole: TenantStaffRole | null =
      activeRole === "OWNER" || activeTenant.ownerId === user.id
        ? "OWNER"
        : activeRole;

    if (!autoRole || !availableTour.autoRoles.includes(autoRole)) {
      return;
    }

    const storageKey = getTutorialStorageKey(
      user.id,
      activeTenant.id,
      availableTour.id
    );

    if (autoCheckedKeyRef.current === storageKey) {
      return;
    }
    autoCheckedKeyRef.current = storageKey;

    const existing = readStorageFlag(storageKey);
    if (existing) {
      return;
    }

    const timer = window.setTimeout(() => {
      setActiveTour(availableTour);
      setCurrentStepIndex(0);
      setOpenedManually(false);
      setIsOpen(true);
    }, 280);

    return () => window.clearTimeout(timer);
  }, [availableTour, activeTenant, activeRole, user.id]);

  const openTour = useCallback(
    (tourId?: TutorialTourId, triggerEl?: HTMLElement | null) => {
      const targetTour = tourId
        ? (TUTORIAL_TOURS.find((t) => t.id === tourId) ?? availableTour)
        : availableTour;
      if (!targetTour) return;

      restoreFocusElRef.current =
        triggerEl ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      setActiveTour(targetTour);
      setCurrentStepIndex(0);
      setOpenedManually(true);
      setIsOpen(true);
    },
    [availableTour]
  );

  const restoreFocusOnClose = useCallback(
    (tour: TutorialTourDefinition | null, stepIndex: number) => {
      const savedTrigger = restoreFocusElRef.current;
      restoreFocusElRef.current = null;

      window.requestAnimationFrame(() => {
        if (savedTrigger && savedTrigger.isConnected) {
          savedTrigger.focus({ preventScroll: true });
          return;
        }
        const currentStep = tour?.steps[stepIndex];
        if (currentStep?.anchorSelector) {
          const anchorEl = document.querySelector<HTMLElement>(
            currentStep.anchorSelector
          );
          if (anchorEl && anchorEl.tabIndex >= 0) {
            anchorEl.focus({ preventScroll: true });
            return;
          }
        }
        const topbarBtn = document.getElementById("topbar-tutorial-trigger");
        if (topbarBtn instanceof HTMLElement) {
          topbarBtn.focus({ preventScroll: true });
        }
      });
    },
    []
  );

  const closeTour = useCallback(
    (persistDismiss = true) => {
      if (persistDismiss && activeTour) {
        const storageKey = getTutorialStorageKey(
          user.id,
          activeTenant?.id,
          activeTour.id
        );
        const existing = readStorageFlag(storageKey);
        if (existing !== "completed") {
          writeStorageFlag(storageKey, "dismissed");
        }
      }
      const closingTour = activeTour;
      const closingStep = currentStepIndex;
      setIsOpen(false);
      setActiveTour(null);
      setCurrentStepIndex(0);
      if (openedManually) {
        restoreFocusOnClose(closingTour, closingStep);
      }
    },
    [
      activeTour,
      activeTenant?.id,
      currentStepIndex,
      openedManually,
      restoreFocusOnClose,
      user.id,
    ]
  );

  const completeTour = useCallback(() => {
    if (activeTour) {
      const storageKey = getTutorialStorageKey(
        user.id,
        activeTenant?.id,
        activeTour.id
      );
      writeStorageFlag(storageKey, "completed");
    }
    const closingTour = activeTour;
    const closingStep = currentStepIndex;
    setIsOpen(false);
    setActiveTour(null);
    setCurrentStepIndex(0);
    if (openedManually) {
      restoreFocusOnClose(closingTour, closingStep);
    }
  }, [
    activeTour,
    activeTenant?.id,
    currentStepIndex,
    openedManually,
    restoreFocusOnClose,
    user.id,
  ]);

  const nextStep = useCallback(() => {
    if (!activeTour) return;
    if (currentStepIndex >= activeTour.steps.length - 1) {
      completeTour();
      return;
    }
    setCurrentStepIndex((prev) => prev + 1);
  }, [activeTour, completeTour, currentStepIndex]);

  const prevStep = useCallback(() => {
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goToStep = useCallback(
    (index: number) => {
      if (!activeTour) return;
      const clamped = Math.max(0, Math.min(activeTour.steps.length - 1, index));
      setCurrentStepIndex(clamped);
    },
    [activeTour]
  );

  const value = useMemo<TutorialContextValue>(
    () => ({
      availableTour,
      activeTour,
      currentStepIndex,
      isOpen,
      openTour,
      closeTour,
      completeTour,
      nextStep,
      prevStep,
      goToStep,
    }),
    [
      availableTour,
      activeTour,
      currentStepIndex,
      isOpen,
      openTour,
      closeTour,
      completeTour,
      nextStep,
      prevStep,
      goToStep,
    ]
  );

  return (
    <TutorialContext.Provider value={value}>
      {children}
      <TutorialPopover openedManually={openedManually} />
    </TutorialContext.Provider>
  );
}

export function useTutorial(): TutorialContextValue {
  const ctx = useContext(TutorialContext);
  if (!ctx) {
    throw new Error("useTutorial debe usarse dentro de TutorialProvider.");
  }
  return ctx;
}

export function useOptionalTutorial(): TutorialContextValue | null {
  return useContext(TutorialContext);
}
