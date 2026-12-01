export function getRealtimeApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const { hostname, port, origin } = window.location;
    const isDirectNextLocal =
      (hostname === "localhost" || hostname === "127.0.0.1") && port === "3000";
    if (!isDirectNextLocal) {
      return `${origin}/api/v1`;
    }
  }
  return (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1"
  ).replace(/\/+$/, "");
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
