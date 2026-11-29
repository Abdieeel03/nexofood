"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useSessionTenant } from "@/modules/app/components/SessionTenantProvider";
import { useTutorial } from "../context/TutorialContext";
import { StoreStyleSelector } from "./StoreStyleSelector";

type PopoverDivElement = HTMLDivElement & {
  showPopover?: () => void;
  hidePopover?: () => void;
};

export const TUTORIAL_POPOVER_ID = "nexofood-guided-tutorial-popover";

export function TutorialPopover({
  openedManually,
}: {
  openedManually: boolean;
}) {
  const { activeTenant } = useSessionTenant();
  const {
    activeTour,
    currentStepIndex,
    isOpen,
    closeTour,
    completeTour,
    nextStep,
    prevStep,
    goToStep,
  } = useTutorial();

  const titleId = useId();
  const descId = useId();
  const popoverRef = useRef<PopoverDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [anchorMatchedKey, setAnchorMatchedKey] = useState<string | null>(null);

  const step = activeTour?.steps[currentStepIndex] ?? null;
  const totalSteps = activeTour?.steps.length ?? 0;
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = totalSteps > 0 && currentStepIndex === totalSteps - 1;
  const currentStepKey =
    isOpen && activeTour && step ? `${activeTour.id}:${step.id}` : null;
  const hasAnchorInDom = Boolean(
    currentStepKey &&
      step?.anchorSelector &&
      !step.wide &&
      anchorMatchedKey === currentStepKey
  );

  // Sincroniza apertura/cierre con el Popover API manual + enfoque programático
  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;

    if (isOpen && activeTour && step) {
      if (typeof el.showPopover === "function") {
        try {
          if (!el.matches(":popover-open")) {
            el.showPopover();
          }
        } catch {
          // Ignorar si ya está abierto o si el navegador no soporta :popover-open
        }
      }

      // Enfoque programático al abrir manualmente o si el usuario no está escribiendo en un campo
      const activeTag = document.activeElement?.tagName;
      const userIsTyping =
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT";
      if (openedManually || !userIsTyping) {
        window.requestAnimationFrame(() => {
          closeBtnRef.current?.focus({ preventScroll: true });
        });
      }
    } else if (typeof el.hidePopover === "function") {
      try {
        if (el.matches(":popover-open")) {
          el.hidePopover();
        }
      } catch {
        // Ignorar si ya está cerrado
      }
    }
  }, [isOpen, activeTour, step, openedManually]);

  // Vincula CSS Anchor Positioning y resaltado visual al elemento objetivo del paso actual
  useEffect(() => {
    if (!isOpen || !step?.anchorSelector || step.wide || !currentStepKey) {
      return;
    }

    let highlightedEl: HTMLElement | null = null;
    const rafId = window.requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(step.anchorSelector!);
      if (target) {
        target.setAttribute("data-tutorial-highlight", "true");
        target.style.setProperty("anchor-name", "--tutorial-target");
        target.scrollIntoView({ behavior: "smooth", block: "nearest" });
        highlightedEl = target;
        setAnchorMatchedKey(currentStepKey);
      } else {
        setAnchorMatchedKey(null);
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (highlightedEl) {
        highlightedEl.removeAttribute("data-tutorial-highlight");
        highlightedEl.style.removeProperty("anchor-name");
      }
    };
  }, [isOpen, step, currentStepIndex, currentStepKey]);

  // Cierre accesible con tecla Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeTour(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeTour]);

  if (!isOpen || !activeTour || !step) {
    return (
      <div
        ref={popoverRef}
        id={TUTORIAL_POPOVER_ID}
        {...({ popover: "manual" } as Record<string, string>)}
        className="tutorial-popover tutorial-popover--floating"
        hidden
      />
    );
  }

  const layoutModeClass =
    hasAnchorInDom && !step.wide
      ? "tutorial-popover--anchored"
      : "tutorial-popover--floating";
  const widthClass = step.wide ? "tutorial-popover--wide" : "";

  return (
    <div
      ref={popoverRef}
      id={TUTORIAL_POPOVER_ID}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={descId}
      {...({ popover: "manual" } as Record<string, string>)}
      className={`tutorial-popover ${layoutModeClass} ${widthClass}`}
    >
      <div className="p-5 space-y-4">
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-mint-subtle text-primary flex items-center justify-center shrink-0">
              <Icon name={step.icon} size={22} />
            </div>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-base font-extrabold text-on-surface leading-snug"
              >
                {step.title}
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-on-surface-variant tabular-nums">
                {activeTour.title} · Paso {currentStepIndex + 1} de {totalSteps}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => closeTour(true)}
            {...({
              popovertarget: TUTORIAL_POPOVER_ID,
              popovertargetaction: "hide",
            } as Record<string, string>)}
            aria-label="Cerrar tutorial"
            className="h-8 w-8 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Descripción principal */}
        <p
          id={descId}
          className="text-sm text-on-surface-variant leading-relaxed"
        >
          {step.description}
        </p>

        {/* Bullets opcionales */}
        {step.bullets && step.bullets.length > 0 && (
          <ul className="space-y-1.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/50 p-3 text-xs text-on-surface">
            {step.bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-2">
                <Icon
                  name="check_small"
                  size={16}
                  className="text-primary shrink-0 mt-0.5"
                />
                <span className="leading-relaxed">{bullet}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Lista de pasos iniciales (owner-welcome paso 1) */}
        {step.checklistItems && step.checklistItems.length > 0 && (
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {step.checklistItems.map((item) => (
              <li key={item.step}>
                <Link
                  href={item.href}
                  onClick={() => closeTour(false)}
                  className="flex items-start gap-2.5 rounded-xl border border-outline-variant/70 bg-surface-container-low/40 p-3 hover:border-primary hover:bg-mint-subtle/30 transition-colors h-full"
                >
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-primary text-on-primary text-xs font-extrabold px-1.5 shrink-0 tabular-nums">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-on-surface block">
                      {item.label}
                    </span>
                    <span className="text-xs text-on-surface-variant leading-snug block mt-0.5">
                      {item.detail}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}

        {/* Selector de estilo embebido (owner-welcome paso 2) */}
        {step.embedStoreStyleSelector && activeTenant && (
          <StoreStyleSelector
            tenantId={activeTenant.id}
            currentStyle={activeTenant.storefrontStyle}
            slug={activeTenant.slug}
            compact
          />
        )}

        {/* Enlaces directos de siguiente acción */}
        {step.actionLinks && step.actionLinks.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {step.actionLinks.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                onClick={() => completeTour()}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  action.variant === "primary"
                    ? "bg-secondary-container text-on-secondary hover:bg-secondary-accent"
                    : "border border-outline-variant bg-surface-card text-on-surface hover:border-primary hover:text-primary"
                }`}
              >
                {action.icon && <Icon name={action.icon} size={15} />}
                <span>{action.label}</span>
              </Link>
            ))}
          </div>
        )}

        {/* Indicadores de progreso y controles */}
        <div className="pt-3 border-t border-outline-variant/50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Pasos del tutorial"
            >
              {activeTour.steps.map((tourStep, idx) => (
                <button
                  key={tourStep.id}
                  type="button"
                  onClick={() => goToStep(idx)}
                  aria-label={`Ir al paso ${idx + 1}: ${tourStep.title}`}
                  aria-current={idx === currentStepIndex ? "step" : undefined}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === currentStepIndex
                      ? "w-5 bg-primary"
                      : "w-2 bg-outline-variant hover:bg-outline"
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => closeTour(true)}
              {...({
                popovertarget: TUTORIAL_POPOVER_ID,
                popovertargetaction: "hide",
              } as Record<string, string>)}
              className="text-xs font-semibold text-on-surface-variant hover:text-on-surface underline underline-offset-2 cursor-pointer"
            >
              Explorar por mi cuenta
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {!isFirstStep && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={prevStep}
              >
                Anterior
              </Button>
            )}

            {isLastStep ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon="check"
                iconPosition="left"
                onClick={completeTour}
              >
                Finalizar
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon="arrow_forward"
                onClick={nextStep}
              >
                Siguiente
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
