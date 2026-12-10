import type { FastifyInstance } from "fastify";
import { AdminRole } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { adminAuthMiddleware } from "../../middlewares/admin/admin-auth.middleware.js";
import { superAdminMiddleware } from "../../middlewares/admin/super-admin.middleware.js";
import { ADMIN_PERMISSION_GROUPS, getDefaultAdminPermissions } from "../../middlewares/admin/admin-permission.middleware.js";

export async function adminPermissionsRoutes(app: FastifyInstance) {
  app.get("/admin/me/permissions", {
    preHandler: [adminAuthMiddleware],
  }, async (request, reply) => {
    const account = await prisma.adminAccount.findUnique({
      where: { id: BigInt(request.adminAuth.adminId) },
      select: { permissions: true },
    });
    if (!account) return reply.code(404).send({ success: false, error: "ADMIN_ACCOUNT_NOT_FOUND" });
    const permissions = Array.isArray(account.permissions)
      ? account.permissions.filter((item): item is string => typeof item === "string")
      : getDefaultAdminPermissions();
    return reply.send({
      success: true,
      data: {
        role: request.adminAuth.role,
        permissions: request.adminAuth.role === AdminRole.SUPER_ADMIN ? ["*"] : permissions,
        groups: ADMIN_PERMISSION_GROUPS,
      },
    });
  });

  app.get("/admin/permissions/catalog", {
    preHandler: [adminAuthMiddleware, superAdminMiddleware],
  }, async (_request, reply) => reply.send({
    success: true,
    data: {
      groups: ADMIN_PERMISSION_GROUPS,
      defaults: getDefaultAdminPermissions(),
    },
  }));

  app.get("/admin/admins/:id/permissions", {
    preHandler: [adminAuthMiddleware, superAdminMiddleware],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!/^\d+$/.test(id)) return reply.code(400).send({ success: false, error: "INVALID_ADMIN_ID" });
    const account = await prisma.adminAccount.findUnique({
      where: { id: BigInt(id) },
      select: { id: true, username: true, email: true, role: true, permissions: true },
    });
    if (!account) return reply.code(404).send({ success: false, error: "ADMIN_NOT_FOUND" });
    const permissions = Array.isArray(account.permissions)
      ? account.permissions.filter((item): item is string => typeof item === "string")
      : getDefaultAdminPermissions();
    return reply.send({ success: true, data: { ...account, id: account.id.toString(), permissions } });
  });

  app.patch("/admin/admins/:id/permissions", {
    preHandler: [adminAuthMiddleware, superAdminMiddleware],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { permissions?: unknown };
    if (!/^\d+$/.test(id) || !Array.isArray(body?.permissions)) {
      return reply.code(400).send({ success: false, error: "INVALID_PERMISSION_INPUT" });
    }
    const allowed = new Set(
      Object.entries(ADMIN_PERMISSION_GROUPS).flatMap(([group, actions]) =>
        actions.map((action) => `${group}.${action}`),
      ),
    );
    const permissions = [...new Set(body.permissions)];
    if (permissions.some((item) => typeof item !== "string" || !allowed.has(item))) {
      return reply.code(400).send({ success: false, error: "UNKNOWN_ADMIN_PERMISSION" });
    }
    const account = await prisma.adminAccount.findUnique({
      where: { id: BigInt(id) },
      select: { id: true, role: true },
    });
    if (!account) return reply.code(404).send({ success: false, error: "ADMIN_NOT_FOUND" });
    if (account.role === AdminRole.SUPER_ADMIN) {
      return reply.code(403).send({ success: false, error: "SUPER_ADMIN_PERMISSIONS_ARE_IMMUTABLE" });
    }
    const updated = await prisma.adminAccount.update({
      where: { id: BigInt(id) },
      data: { permissions },
      select: { id: true, username: true, email: true, role: true, permissions: true },
    });
    return reply.send({
      success: true,
      data: { ...updated, id: updated.id.toString(), permissions },
    });
  });
}
