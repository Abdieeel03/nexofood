"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import QRCode from "qrcode";
import { buildStoreShareDisplayUrl, buildStoreShareUrl } from "@/lib/store-url";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

export type ShareMode = "url" | "qr";

export interface ShareStoreDialogProps {
  open: boolean;
  onClose: () => void;
  storeName: string;
  storeSlug: string;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback abajo si el contexto no permite Clipboard API
    }
  }

  if (typeof document === "undefined") return false;

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  textarea.style.pointerEvents = "none";
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Genera una imagen PNG de alta resolución lista para imprimir o compartir,
 * incluyendo nombre del local, código QR y el subdominio público.
 */
async function buildPrintableQrPngBlob(
  storeName: string,
  displayUrl: string,
  shareUrl: string
): Promise<Blob> {
  const width = 960;
  const height = 1140;
  const qrSize = 700;

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, shareUrl, {
    width: qrSize,
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: "#161d19",
      light: "#ffffff",
    },
  });

  const cardCanvas = document.createElement("canvas");
  cardCanvas.width = width;
  cardCanvas.height = height;
  const ctx = cardCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo inicializar el lienzo para exportar el QR.");
  }

  // Fondo blanco limpio
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Franja superior de marca
  ctx.fillStyle = "#006c49";
  ctx.fillRect(0, 0, width, 16);

  // Nombre del restaurante
  ctx.fillStyle = "#161d19";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const safeName = storeName.trim() || "Mi Restaurante";
  let fontSize = 44;
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  while (ctx.measureText(safeName).width > width - 120 && fontSize > 26) {
    fontSize -= 2;
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  }
  ctx.fillText(safeName, width / 2, 102);

  // Subtítulo
  ctx.fillStyle = "#3c4a42";
  ctx.font = '600 24px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillText("Escanea para ver la carta y pedir en línea", width / 2, 158);

  // Código QR centrado
  const qrX = (width - qrSize) / 2;
  const qrY = 212;
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // Subdominio público al pie
  ctx.fillStyle = "#006c49";
  let urlFontSize = 30;
  ctx.font = `700 ${urlFontSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  while (ctx.measureText(displayUrl).width > width - 120 && urlFontSize > 20) {
    urlFontSize -= 2;
    ctx.font = `700 ${urlFontSize}px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif`;
  }
  ctx.fillText(displayUrl, width / 2, 982);

  ctx.fillStyle = "#6c7a71";
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillText("Impulsado por NexoFood", width / 2, 1056);

  return new Promise<Blob>((resolve, reject) => {
    cardCanvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo generar el archivo PNG del QR."));
          return;
        }
        resolve(blob);
      },
      "image/png",
      1
    );
  });
}

export const ShareStoreDialog: React.FC<ShareStoreDialogProps> = ({
  open,
  onClose,
  storeName,
  storeSlug,
}) => {
  const [mode, setMode] = useState<ShareMode>("url");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const [isDownloadingSvg, setIsDownloadingSvg] = useState(false);
  const [qrSavedNotice, setQrSavedNotice] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const copyFeedbackTimerRef = useRef<number | null>(null);
  const qrFeedbackTimerRef = useRef<number | null>(null);
  const urlFieldId = useId();

  const safeSlug = storeSlug.trim().toLowerCase();
  const displayUrl = safeSlug ? buildStoreShareDisplayUrl(safeSlug) : "";
  const shareUrl = safeSlug ? buildStoreShareUrl(safeSlug) : "";

  useEffect(() => {
    return () => {
      if (copyFeedbackTimerRef.current) {
        window.clearTimeout(copyFeedbackTimerRef.current);
      }
      if (qrFeedbackTimerRef.current) {
        window.clearTimeout(qrFeedbackTimerRef.current);
      }
    };
  }, []);

  // Renderiza el QR en el canvas cuando el modal está abierto en modo QR
  useEffect(() => {
    if (!open || mode !== "qr" || !shareUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    QRCode.toCanvas(
      canvas,
      shareUrl,
      {
        width: 464,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#161d19",
          light: "#ffffff",
        },
      },
      (err) => {
        if (cancelled) return;
        // Limpiar dimensiones inline de qrcode para respetar tamaño responsivo CSS
        canvas.style.width = "";
        canvas.style.height = "";
        if (err) {
          setQrError("No se pudo generar el código QR. Inténtalo nuevamente.");
        } else {
          setQrError(null);
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [open, mode, shareUrl]);

  const handleClose = () => {
    setCopied(false);
    setCopyError(null);
    setQrError(null);
    setQrSavedNotice(false);
    setMode("url");
    onClose();
  };

  const handleSelectMode = (nextMode: ShareMode) => {
    setMode(nextMode);
    setCopyError(null);
    setQrError(null);
    setQrSavedNotice(false);
  };

  const handleCopyUrl = async () => {
    if (!shareUrl) return;
    setCopyError(null);
    const ok = await copyTextToClipboard(shareUrl);
    if (!ok) {
      setCopyError(
        "No pudimos copiar automáticamente. Selecciona el enlace y cópialo manualmente."
      );
      urlInputRef.current?.select();
      return;
    }

    setCopied(true);
    if (copyFeedbackTimerRef.current) {
      window.clearTimeout(copyFeedbackTimerRef.current);
    }
    copyFeedbackTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2500);
  };

  const handleDownloadPng = async () => {
    if (!shareUrl || !displayUrl || isDownloadingPng) return;
    setIsDownloadingPng(true);
    setQrError(null);
    try {
      const blob = await buildPrintableQrPngBlob(storeName, displayUrl, shareUrl);
      const objectUrl = URL.createObjectURL(blob);
      triggerDownload(objectUrl, `qr-${safeSlug || "local"}.png`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      setQrSavedNotice(true);
      if (qrFeedbackTimerRef.current) {
        window.clearTimeout(qrFeedbackTimerRef.current);
      }
      qrFeedbackTimerRef.current = window.setTimeout(() => {
        setQrSavedNotice(false);
      }, 2500);
    } catch (err) {
      setQrError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la imagen del código QR."
      );
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleDownloadSvg = async () => {
    if (!shareUrl || isDownloadingSvg) return;
    setIsDownloadingSvg(true);
    setQrError(null);
    try {
      const svgString = await QRCode.toString(shareUrl, {
        type: "svg",
        width: 512,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#161d19",
          light: "#ffffff",
        },
      });
      const blob = new Blob([svgString], {
        type: "image/svg+xml;charset=utf-8",
      });
      const objectUrl = URL.createObjectURL(blob);
      triggerDownload(objectUrl, `qr-${safeSlug || "local"}.svg`);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      setQrSavedNotice(true);
      if (qrFeedbackTimerRef.current) {
        window.clearTimeout(qrFeedbackTimerRef.current);
      }
      qrFeedbackTimerRef.current = window.setTimeout(() => {
        setQrSavedNotice(false);
      }, 2500);
    } catch {
      setQrError("No se pudo exportar el código QR en formato SVG.");
    } finally {
      setIsDownloadingSvg(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      size="md"
      title={`Compartir ${storeName}`}
      description="Elige si quieres copiar el enlace público o generar y guardar el código QR del local."
      footer={
        <Button type="button" variant="outline" size="sm" onClick={handleClose}>
          Cerrar
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Selector de método para compartir */}
        <div
          role="tablist"
          aria-label="Opciones para compartir el local"
          className="grid grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-surface-container-low border border-outline-variant/50"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "url"}
            onClick={() => handleSelectMode("url")}
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              mode === "url"
                ? "bg-surface-card text-primary shadow-level-1 border border-primary/25"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-card/60"
            }`}
          >
            <Icon name="link" size={18} />
            <span>Copiar URL</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "qr"}
            onClick={() => handleSelectMode("qr")}
            className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              mode === "qr"
                ? "bg-surface-card text-primary shadow-level-1 border border-primary/25"
                : "text-on-surface-variant hover:text-on-surface hover:bg-surface-card/60"
            }`}
          >
            <Icon name="qr_code_2" size={18} />
            <span>Generar QR</span>
          </button>
        </div>

        {mode === "url" ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-low/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={urlFieldId}
                  className="text-xs font-bold uppercase tracking-wider text-on-surface-variant"
                >
                  Enlace público del local
                </label>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-mint-subtle text-primary text-[11px] font-bold">
                  <Icon name="public" size={13} />
                  <span>Subdominio</span>
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <input
                  ref={urlInputRef}
                  id={urlFieldId}
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  onClick={(e) => e.currentTarget.select()}
                  className="flex-1 min-h-[44px] rounded-xl border border-outline-variant bg-surface-card px-3.5 py-2 text-sm font-semibold text-on-surface focus:outline-none focus:border-primary select-all"
                />
                <Button
                  type="button"
                  variant={copied ? "secondary" : "primary"}
                  size="md"
                  icon={copied ? "check" : "content_copy"}
                  iconPosition="left"
                  onClick={handleCopyUrl}
                  className="shrink-0"
                >
                  {copied ? "¡Copiado!" : "Copiar URL"}
                </Button>
              </div>

              <p className="text-xs text-on-surface-variant leading-relaxed">
                Dominio asignado:{" "}
                <span className="font-bold text-primary">{displayUrl}</span>.
                Compártelo por WhatsApp, redes sociales o mensajes para que tus
                clientes ingresen directo a tu carta.
              </p>
            </div>

            {copyError && (
              <p
                role="alert"
                className="text-xs font-semibold text-error flex items-center gap-1.5"
              >
                <Icon name="error" size={16} />
                <span>{copyError}</span>
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-low/60 p-5 flex flex-col items-center text-center gap-3">
              <div className="rounded-2xl bg-white p-4 border border-outline-variant/50 shadow-level-1 flex flex-col items-center gap-2.5">
                <p className="text-sm font-extrabold text-on-surface max-w-[230px] truncate">
                  {storeName}
                </p>
                <canvas
                  ref={canvasRef}
                  aria-label={`Código QR de ${storeName} (${displayUrl})`}
                  className="w-48 h-48 sm:w-56 sm:h-56 max-w-full aspect-square block rounded-lg"
                />
                <p className="text-xs font-bold text-primary max-w-[240px] truncate">
                  {displayUrl}
                </p>
              </div>

              <p className="text-xs text-on-surface-variant max-w-sm leading-relaxed">
                Al escanear este QR tus clientes irán directo a{" "}
                <span className="font-bold text-on-surface">{shareUrl}</span>.
                Guárdalo para imprimirlo en mesas, volantes o publicarlo en
                redes.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1 w-full">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  icon={qrSavedNotice ? "check" : "download"}
                  iconPosition="left"
                  isLoading={isDownloadingPng}
                  onClick={handleDownloadPng}
                >
                  {qrSavedNotice ? "¡QR guardado!" : "Guardar QR (PNG)"}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  icon="code"
                  iconPosition="left"
                  isLoading={isDownloadingSvg}
                  onClick={handleDownloadSvg}
                >
                  Descargar SVG
                </Button>
              </div>
            </div>

            {qrError && (
              <p
                role="alert"
                className="text-xs font-semibold text-error flex items-center justify-center gap-1.5"
              >
                <Icon name="error" size={16} />
                <span>{qrError}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
};
