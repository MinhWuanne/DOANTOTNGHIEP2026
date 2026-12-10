import { FastifyInstance } from "fastify";
import { prisma } from "../../../lib/prisma.js";
import { adminAuthController } from "../../../controllers/admin/auth/admin-auth.controller.js";

export async function adminAuthRoutes(app: FastifyInstance) {
  // POST /admin/auth/login
  app.post("/admin/auth/login", async (request, reply) => {
    try {
      const body = request.body as {
        username?: string | null;
        email?: string | null;
        password: string;
      };

      const result = await adminAuthController.login(body);
      const admin = result.admin as { id: bigint | string; username: string; role: string };
      await prisma.adminAuditLog.create({
        data: {
          adminId: BigInt(admin.id),
          adminUsername: admin.username,
          adminRole: admin.role,
          action: "LOGIN",
          module: "auth",
          method: "POST",
          path: "/admin/auth/login",
          statusCode: 200,
          ipAddress: (request.ip ?? "").slice(0, 64) || null,
          userAgent: String(request.headers["user-agent"] ?? "").slice(0, 500) || null,
        },
      });

      return reply.send({
        success: true,
        data: result,
      });
    } catch (error) {
      return handleAdminAuthError(reply, error);
    }
  });
}

function handleAdminAuthError(reply: any, error: unknown) {
  if (!(error instanceof Error)) {
    return reply.code(500).send({
      success: false,
      error: "INTERNAL_SERVER_ERROR",
    });
  }

  const statusMap: Record<string, number> = {
    USERNAME_OR_EMAIL_REQUIRED: 400,
    INVALID_ADMIN_CREDENTIALS: 401,
    ADMIN_ACCOUNT_NOT_ACTIVE: 403,
  };

  const statusCode = statusMap[error.message] ?? 500;

  return reply.code(statusCode).send({
    success: false,
    error: error.message,
  });
}