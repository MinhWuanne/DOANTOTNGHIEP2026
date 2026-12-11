import { getAccessToken } from "../../utils/auth";
import { API_BASE_URL } from "./api-config";

export type NotificationActor = "MEMBER" | "FRANCHISE" | "ADMIN";
export type NotificationItem = {
  id: string;
  recipientType: NotificationActor;
  recipientId: string;
  type: string;
  title: string;
  message: string;
  targetUrl: string | null;
  metadata: unknown;
  readAt: string | null;
  createdAt: string;
};
export type NotificationInbox = {
  items: NotificationItem[];
  unreadCount: number;
  total: number;
  nextCursor: string | null;
};

async function request<T>(actor: NotificationActor, path: string, init: RequestInit = {}): Promise<T> {
  const token = getAccessToken(actor);
  if (!token) throw new Error("AUTHORIZATION_REQUIRED");
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error ?? "NOTIFICATION_REQUEST_FAILED");
  return result.data as T;
}

export function getNotificationInbox(actor: NotificationActor, options: { unreadOnly?: boolean; cursor?: string; limit?: number } = {}) {
  const params = new URLSearchParams();
  if (options.unreadOnly) params.set("unreadOnly", "true");
  if (options.cursor) params.set("cursor", options.cursor);
  if (options.limit) params.set("limit", String(options.limit));
  const base = actor === "ADMIN" ? "/notifications/admin" : "/notifications/me";
  return request<NotificationInbox>(actor, `${base}${params.size ? `?${params.toString()}` : ""}`);
}

export function markNotificationRead(actor: NotificationActor, id: string) {
  const base = actor === "ADMIN" ? "/notifications/admin" : "/notifications/me";
  return request<{ updated: boolean }>(actor, `${base}/${id}/read`, { method: "PATCH" });
}

export function markAllNotificationsRead(actor: NotificationActor) {
  const base = actor === "ADMIN" ? "/notifications/admin" : "/notifications/me";
  return request<{ count: number }>(actor, `${base}/read-all`, { method: "POST" });
}
