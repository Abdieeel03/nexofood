function isLocalhostUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname.endsWith(".localhost")
    );
  } catch {
    return false;
  }
}

export function getRealtimeApiBaseUrl(): string {
  const configured = (
    process.env.NEXT_PUBLIC_REALTIME_API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  // En producción (cuando apunta a un host remoto como https://api.nexofood-app.com/api/v1),
  // conectar WebSocket y SSE directamente a la API en lugar del dominio del frontend.
  if (configured && !isLocalhostUrl(configured)) {
    return configured;
  }

  // En desarrollo local tras dev-proxy.mjs (puerto 8888 o túnel ngrok),
  // usar el mismo origen para pasar por el proxy inverso local.
  if (typeof window !== "undefined") {
    const { hostname, port, origin } = window.location;
    const isDirectNextLocal =
      (hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname.endsWith(".localhost")) &&
      port === "3000";
    if (!isDirectNextLocal) {
      return `${origin}/api/v1`;
    }
  }

  return configured || "http://localhost:8080/api/v1";
}

export function getRealtimeWsBaseUrl(): string {
  const httpBase = getRealtimeApiBaseUrl();
  if (httpBase.startsWith("https://")) {
    return `wss://${httpBase.slice("https://".length)}`;
  }
  if (httpBase.startsWith("http://")) {
    return `ws://${httpBase.slice("http://".length)}`;
  }
  return httpBase;
}
