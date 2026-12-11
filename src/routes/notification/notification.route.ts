import { FastifyInstance } from "fastify";
import { AccountPlatform } from "../../generated/prisma/enums.js";
import { authMiddleware } from "../../middlewares/auth/auth.middleware.js";
import { adminAuthMiddleware } from "../../middlewares/admin/admin-auth.middleware.js";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationRecipientType,
} from "../../services/notification/notification.service.js";

function parseLimit(value: unknown): number {
  const parsed = Number(value ?? 20);
  return Number.isFinite(parsed) ? Math.min(Math.max(Math.floor(parsed), 1), 50) : 20;
}

export async function notificationRoutes(app: FastifyInstance) {
  app.get("/notifications/me", { preHandler: [authMiddleware] }, async (request, reply) => {
    const platform = request.auth.platform;
    if (platform !== AccountPlatform.MEMBER && platform !== AccountPlatform.FRANCHISE) {
      return reply.code(403).send({ success: false, error: "UNSUPPORTED_NOTIFICATION_RECIPIENT" });
    }
    const query = request.query as { unreadOnly?: string; cursor?: string; limit?: string };
    if (query.cursor && !/^[1-9]\\d*$/.test(query.cursor)) {
      return reply.code(400).send({ success: false, error: "INVALID_NOTIFICATION_CURSOR" });
    }
    const data = await listNotifications(platform as NotificationRecipientType, request.auth.accountId, {
      unreadOnly: query.unreadOnly === "true",
      cursor: query.cursor,
      limit: parseLimit(query.limit),
    });
    return reply.send({ success: true, data });
  });

  app.patch("/notifications/me/:id/read", { preHandler: [authMiddleware] }, async (request, reply) => {
    const platform = request.auth.platform;
    if (platform !== AccountPlatform.MEMBER && platform !== AccountPlatform.FRANCHISE) {
      return reply.code(403).send({ success: false, error: "UNSUPPORTED_NOTIFICATION_RECIPIENT" });
    }
    const { id } = request.params as { id: string };
    if (!/^\d+$/.test(id)) return reply.code(400).send({ success: false, error: "INVALID_NOTIFICATION_ID" });
    const updated = await markNotificationRead(platform as NotificationRecipientType, request.auth.accountId, id);
    return reply.send({ success: true, data: { updated } });
  });

  app.post("/notifications/me/read-all", { preHandler: [authMiddleware] }, async (request, reply) => {
    const platform = request.auth.platform;
    if (platform !== AccountPlatform.MEMBER && platform !== AccountPlatform.FRANCHISE) {
      return reply.code(403).send({ success: false, error: "UNSUPPORTED_NOTIFICATION_RECIPIENT" });
    }
    const count = await markAllNotificationsRead(platform as NotificationRecipientType, request.auth.accountId);
    return reply.send({ success: true, data: { count } });
  });

  app.get("/notifications/admin", { preHandler: [adminAuthMiddleware] }, async (request, reply) => {
    const query = request.query as { unreadOnly?: string; cursor?: string; limit?: string };
    if (query.cursor && !/^[1-9]\\d*$/.test(query.cursor)) {
      return reply.code(400).send({ success: false, error: "INVALID_NOTIFICATION_CURSOR" });
    }
    const data = await listNotifications("ADMIN", request.adminAuth.adminId, {
      unreadOnly: query.unreadOnly === "true",
      cursor: query.cursor,
      limit: parseLimit(query.limit),
    });
    return reply.send({ success: true, data });
  });

  app.patch("/notifications/admin/:id/read", { preHandler: [adminAuthMiddleware] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!/^\d+$/.test(id)) return reply.code(400).send({ success: false, error: "INVALID_NOTIFICATION_ID" });
    const updated = await markNotificationRead("ADMIN", request.adminAuth.adminId, id);
    return reply.send({ success: true, data: { updated } });
  });

  app.post("/notifications/admin/read-all", { preHandler: [adminAuthMiddleware] }, async (request, reply) => {
    const count = await markAllNotificationsRead("ADMIN", request.adminAuth.adminId);
    return reply.send({ success: true, data: { count } });
  });
}
