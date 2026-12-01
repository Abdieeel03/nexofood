"use client";

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

let sharedAudioContext: AudioContext | null = null;
let unlockListenersAttached = false;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as WebkitWindow;
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;

  if (!sharedAudioContext) {
    try {
      sharedAudioContext = new Ctor();
    } catch {
      return null;
    }
  }

  return sharedAudioContext;
}

function attachUnlockListeners(): void {
  if (unlockListenersAttached || typeof window === "undefined") return;
  unlockListenersAttached = true;

  const unlock = () => {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {
        // Ignorar si el navegador bloquea el desbloqueo
      });
    }

    if (ctx.state === "running") {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    }
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

if (typeof window !== "undefined") {
  attachUnlockListeners();
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSeconds: number,
  durationSeconds: number,
  peakGain: number
): void {
  const now = ctx.currentTime + startOffsetSeconds;
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, now);

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSeconds);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start(now);
  oscillator.stop(now + durationSeconds + 0.02);
}

function withUnlockedAudioContext(callback: (ctx: AudioContext) => void): void {
  attachUnlockListeners();
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === "running") {
          callback(ctx);
        }
      })
      .catch(() => {
        // No-op si el navegador bloquea reproducción automática
      });
    return;
  }

  if (ctx.state === "running") {
    try {
      callback(ctx);
    } catch {
      // No-op ante errores de hardware de audio
    }
  }
}

/**
 * Reproduce un timbre agradable de dos tonos (587.33 Hz -> 880 Hz)
 * para alertar la llegada de nuevos pedidos.
 */
export function playOrderSound(): void {
  withUnlockedAudioContext((ctx) => {
    playTone(ctx, 587.33, 0, 0.16, 0.14);
    playTone(ctx, 880, 0.14, 0.24, 0.16);
  });
}

/**
 * Reproduce un timbre sutil y limpio (659.25 Hz) para notificaciones generales.
 */
export function playNotificationSound(): void {
  withUnlockedAudioContext((ctx) => {
    playTone(ctx, 659.25, 0, 0.2, 0.11);
  });
}
