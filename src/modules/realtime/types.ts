import { z } from "zod";

export type RealtimeTopic =
  | "ORDERS"
  | "DISPATCH"
  | "INVENTORY"
  | "CATALOG"
  | "MEMBERS"
  | "CUSTOMERS"
  | "PAYMENTS"
  | "TRACKING";

export type RealtimeConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export interface TenantRealtimeMessage {
  type: "CONNECTED" | "EVENT" | "HEARTBEAT" | "PONG";
  topic?: RealtimeTopic;
  action?: string;
  tenantId?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  timestamp?: string;
}

export const realtimeTicketResponseSchema = z.object({
  ticket: z.string().min(1),
  expiresAt: z.string().optional(),
  expiresInSeconds: z.number().optional(),
});

export type RealtimeTicketResponse = z.infer<typeof realtimeTicketResponseSchema>;

export interface TenantRealtimeContextValue {
  status: RealtimeConnectionStatus;
  isConnected: boolean;
  lastEventAt: number | null;
  reconnect: () => void;
}
