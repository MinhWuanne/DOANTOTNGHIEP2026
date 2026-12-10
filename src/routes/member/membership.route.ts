import { FastifyInstance } from "fastify";
import { AccountPlatform } from "../../generated/prisma/enums.js";
import { authMiddleware } from "../../middlewares/auth/auth.middleware.js";
import { getMemberMembership } from "../../services/member/membership.service.js";

export async function membershipRoutes(app: FastifyInstance) {
  app.get("/membership/me", { preHandler: [authMiddleware] }, async (request, reply) => {
    if (request.auth.platform !== AccountPlatform.MEMBER) {
      return reply.code(403).send({ success: false, error: "MEMBER_ACCOUNT_REQUIRED" });
    }

    try {
      const data = await getMemberMembership(request.auth.accountId);
      return reply.send({ success: true, data });
    } catch (error) {
      request.log.error({ err: error }, "Failed to load member membership");
      return reply.code(500).send({ success: false, error: "MEMBERSHIP_LOAD_FAILED" });
    }
  });
}
