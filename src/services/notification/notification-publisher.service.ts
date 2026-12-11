import { prisma } from "../../lib/prisma.js";

export type NotificationActor = "MEMBER" | "FRANCHISE" | "ADMIN";

export async function publishNotification(input: {
  recipientType: NotificationActor;
  recipientId: bigint | string | number;
  type: string;
  title: string;
  message: string;
  targetUrl?: string | null;
  metadata?: unknown;
}) {
  try {
    await prisma.notification.create({
      data: {
        recipientType: input.recipientType,
        recipientId: BigInt(input.recipientId),
        type: input.type.slice(0, 60),
        title: input.title.trim().slice(0, 180),
        message: input.message.trim(),
        targetUrl: input.targetUrl?.slice(0, 500) ?? null,
        ...(input.metadata === undefined ? {} : { metadata: input.metadata as any }),
      },
    });
  } catch (error) {
    console.error("[NOTIFICATION] publish failed", error);
  }
}

export async function publishAdminNotifications(input: {
  type: string;
  title: string;
  message: string;
  targetUrl?: string | null;
  metadata?: unknown;
}) {
  try {
    const admins = await prisma.adminAccount.findMany({
      where: { status: "ACTIVE" },
      select: { id: true },
    });
    await Promise.all(admins.map(admin => publishNotification({
      recipientType: "ADMIN",
      recipientId: admin.id,
      ...input,
    })));
  } catch (error) {
    console.error("[NOTIFICATION] admin fan-out failed", error);
  }
}

export async function publishAccountNotification(input: {
  recipientType: "MEMBER" | "FRANCHISE";
  recipientId: bigint | string | number;
  type: string;
  title: string;
  message: string;
  targetUrl?: string | null;
  metadata?: unknown;
}) {
  return publishNotification(input);
}
