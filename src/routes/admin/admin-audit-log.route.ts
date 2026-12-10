import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma.js";
import { adminAuthMiddleware } from "../../middlewares/admin/admin-auth.middleware.js";
import { superAdminMiddleware } from "../../middlewares/admin/super-admin.middleware.js";

export async function adminAuditLogRoutes(app: FastifyInstance) {
  app.get("/admin/audit-logs", {
    preHandler: [adminAuthMiddleware, superAdminMiddleware],
  }, async (request, reply) => {
    const query = request.query as {
      page?: string; limit?: string; search?: string; admin?: string;
      action?: string; module?: string; from?: string; to?: string;
    };
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(10, Number(query.limit) || 25));
    const where: any = {};
    if (query.admin?.trim()) where.adminUsername = { contains: query.admin.trim() };
    if (query.action) where.action = query.action.toUpperCase();
    if (query.module) where.module = query.module;
    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { adminUsername: { contains: term } },
        { path: { contains: term } },
        { module: { contains: term } },
      ];
    }
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from && !Number.isNaN(Date.parse(query.from))) where.createdAt.gte = new Date(query.from);
      if (query.to && !Number.isNaN(Date.parse(query.to))) where.createdAt.lte = new Date(query.to);
    }
    const [items, total, modules] = await Promise.all([
      prisma.adminAuditLog.findMany({
        where, orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit, take: limit,
      }),
      prisma.adminAuditLog.count({ where }),
      prisma.adminAuditLog.findMany({
        distinct: ["module"], select: { module: true }, orderBy: { module: "asc" },
      }),
    ]);
    return reply.send({
      success: true,
      data: {
        items: items.map((item) => ({ ...item, id: item.id.toString(), adminId: item.adminId?.toString() ?? null })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        modules: modules.map((item) => item.module),
      },
    });
  });
}
