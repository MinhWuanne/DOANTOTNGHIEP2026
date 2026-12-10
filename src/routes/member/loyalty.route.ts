import { FastifyInstance } from "fastify";
import { AccountPlatform } from "../../generated/prisma/enums.js";
import { authMiddleware } from "../../middlewares/auth/auth.middleware.js";
import { loyaltyService } from "../../services/member/loyalty.service.js";

export async function loyaltyRoutes(app: FastifyInstance) {
  app.get("/loyalty/me", { preHandler: [authMiddleware] }, async (request, reply) => {
    if (request.auth.platform !== AccountPlatform.MEMBER) {
      return reply.code(403).send({ success: false, error: "MEMBER_ACCOUNT_REQUIRED" });
    }
    try {
      const data = await loyaltyService.getMemberSummary(BigInt(request.auth.accountId));
      return reply.send({ success: true, data });
    } catch (error) {
      request.log.error({ err: error }, "Failed to load member loyalty");
      return reply.code(500).send({ success: false, error: "LOYALTY_LOAD_FAILED" });
    }
  });
}
