export function scrollToFeedbackTop(element?: HTMLElement | null): void {
  if (typeof window === "undefined") return;

  if (element && typeof element.scrollIntoView === "function") {
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  window.scrollTo?.({ top: 0, behavior: "smooth" });
  document.documentElement?.scrollTo?.({ top: 0, behavior: "smooth" });
  document
    .getElementById("saas-main-content")
    ?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}
