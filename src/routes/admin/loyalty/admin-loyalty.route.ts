import { FastifyInstance } from "fastify";
import { adminAuthMiddleware } from "../../../middlewares/admin/admin-auth.middleware.js";
import { adminOnlyMiddleware } from "../../../middlewares/admin/admin-only.middleware.js";
import { loyaltyService } from "../../../services/member/loyalty.service.js";

export async function adminLoyaltyRoutes(app: FastifyInstance) {
  const adminAuth = { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] };

  app.get("/admin/loyalty", adminAuth, async (request, reply) => {
    try {
      const query = request.query as { page?: string; limit?: string; search?: string };
      const page = Math.max(1, Number(query.page ?? 1));
      const limit = [10, 20, 50].includes(Number(query.limit)) ? Number(query.limit) : 20;
      if (!Number.isInteger(page)) return reply.code(400).send({ success: false, error: "INVALID_PAGINATION" });
      const data = await loyaltyService.getAdminOverview(page, limit, query.search?.trim() ?? "");
      return reply.send({ success: true, data });
    } catch (error) {
      request.log.error({ err: error }, "Failed to load loyalty overview");
      return reply.code(500).send({ success: false, error: "LOYALTY_ADMIN_LOAD_FAILED" });
    }
  });

  app.get("/admin/loyalty/:accountId", adminAuth, async (request, reply) => {
    try {
      const { accountId } = request.params as { accountId: string };
      if (!/^\d+$/.test(accountId)) return reply.code(400).send({ success: false, error: "INVALID_ID" });
      const data = await loyaltyService.getAdminMemberDetail(BigInt(accountId));
      return reply.send({ success: true, data });
    } catch (error) {
      const message = error instanceof Error ? error.message : "INTERNAL_SERVER_ERROR";
      return reply.code(message === "POINTS_ACCOUNT_NOT_FOUND" ? 404 : 500).send({ success: false, error: message });
    }
  });

  app.post("/admin/loyalty/:accountId/adjust", adminAuth, async (request, reply) => {
    try {
      const { accountId } = request.params as { accountId: string };
      const body = request.body as { delta?: number; reason?: string };
      if (!/^\d+$/.test(accountId)) return reply.code(400).send({ success: false, error: "INVALID_ID" });
      const data = await loyaltyService.adjustPoints(BigInt(accountId), Number(body.delta), String(body.reason ?? ""), request.adminAuth.adminId);
      return reply.code(201).send({ success: true, data });
    } catch (error) {
      const message = error instanceof Error ? error.message : "INTERNAL_SERVER_ERROR";
      const status = ["INVALID_POINTS_ADJUSTMENT", "ADJUSTMENT_REASON_REQUIRED", "INSUFFICIENT_POINTS"].includes(message) ? 400 : message === "MEMBER_NOT_FOUND" ? 404 : 500;
      return reply.code(status).send({ success: false, error: message });
    }
  });
}
