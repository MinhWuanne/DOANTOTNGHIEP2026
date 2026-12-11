import { prisma } from "../../lib/prisma.js";

export type NotificationRecipientType = "MEMBER" | "FRANCHISE" | "ADMIN";

export interface CreateNotificationInput {
  recipientType: NotificationRecipientType;
  recipientId: bigint | string | number;
  type: string;
  title: string;
  message: string;
  targetUrl?: string | null;
  metadata?: unknown;
}

export async function createNotification(input: CreateNotificationInput) {
  const title = input.title.trim();
  const message = input.message.trim();
  if (!title || !message) throw new Error("NOTIFICATION_CONTENT_REQUIRED");
  return prisma.notification.create({
    data: {
      recipientType: input.recipientType,
      recipientId: BigInt(input.recipientId),
      type: input.type.trim().slice(0, 60),
      title: title.slice(0, 180),
      message,
      targetUrl: input.targetUrl?.slice(0, 500) ?? null,
      ...(input.metadata === undefined ? {} : { metadata: input.metadata as any }),
    },
  });
}

export async function listNotifications(
  recipientType: NotificationRecipientType,
  recipientId: bigint | string | number,
  options: { unreadOnly?: boolean; cursor?: string; limit?: number } = {},
) {
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 50);
  const where: any = {
    recipientType,
    recipientId: BigInt(recipientId),
    ...(options.unreadOnly ? { readAt: null } : {}),
  };
  const [items, unreadCount, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      ...(options.cursor ? { skip: 1, cursor: { id: BigInt(options.cursor) } } : {}),
    }),
    prisma.notification.count({
      where: { recipientType, recipientId: BigInt(recipientId), readAt: null },
    }),
    prisma.notification.count({ where }),
  ]);
  return {
    items,
    unreadCount,
    total,
    nextCursor: items.length === limit ? items[items.length - 1].id.toString() : null,
  };
}

export async function markNotificationRead(
  recipientType: NotificationRecipientType,
  recipientId: bigint | string | number,
  notificationId: bigint | string,
) {
  const result = await prisma.notification.updateMany({
    where: {
      id: BigInt(notificationId),
      recipientType,
      recipientId: BigInt(recipientId),
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  return result.count > 0;
}

export async function markAllNotificationsRead(
  recipientType: NotificationRecipientType,
  recipientId: bigint | string | number,
) {
  const result = await prisma.notification.updateMany({
    where: { recipientType, recipientId: BigInt(recipientId), readAt: null },
    data: { readAt: new Date() },
  });
  return result.count;
}
