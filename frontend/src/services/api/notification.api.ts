import { apiRequest } from "./api-config";

export type NotificationItem = {
  id: string;
  recipientType: "MEMBER" | "FRANCHISE" | "ADMIN";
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

export async function getNotificationInbox(
  actor: "MEMBER" | "FRANCHISE" | "ADMIN",
  options: { unreadOnly?: boolean; cursor?: string; limit?: number } = {},
): Promise<NotificationInbox> {
  const params = new URLSearchParams();
  if (options.unreadOnly) params.set("unreadOnly", "true");
  if (options.cursor) params.set("cursor", options.cursor);
  if (options.limit) params.set("limit", String(options.limit));
  const path = actor === "ADMIN" ? "/notifications/admin" : "/notifications/me";
  const response = await apiRequest<{ success: boolean; data: NotificationInbox }>(
    `${path}${params.size ? `?${params.toString()}` : ""}`,
    { method: "GET", actor },
  );
  return response.data;
}

export async function markNotificationRead(actor: "MEMBER" | "FRANCHISE" | "ADMIN", id: string) {
  const path = actor === "ADMIN" ? `/notifications/admin/${id}/read` : `/notifications/me/${id}/read`;
  return apiRequest(path, { method: "PATCH", actor });
}

export async function markAllNotificationsRead(actor: "MEMBER" | "FRANCHISE" | "ADMIN") {
  const path = actor === "ADMIN" ? "/notifications/admin/read-all" : "/notifications/me/read-all";
  return apiRequest(path, { method: "POST", actor });
}
