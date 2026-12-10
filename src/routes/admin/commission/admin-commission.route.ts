import { FastifyInstance } from "fastify";

import { adminCommissionController } from "../../../controllers/admin/commission/admin-commission.controller.js";

import { adminAuthMiddleware } from "../../../middlewares/admin/admin-auth.middleware.js";
import { adminOnlyMiddleware } from "../../../middlewares/admin/admin-only.middleware.js";

export async function adminCommissionRoutes(
  app: FastifyInstance,
) {
  const adminAuth = {
    preHandler: [
      adminAuthMiddleware,
      adminOnlyMiddleware,
    ],
  };

  // GET /admin/commissions
  app.get(
    "/admin/commissions",
    adminAuth,
    async (_request, reply) => {
      try {
        const commissions =
          await adminCommissionController.getCommissions();

        return reply.send({
          success: true,
          data: commissions,
        });
      } catch (error) {
        return handleAdminCommissionError(
          reply,
          error,
        );
      }
    },
  );

  // GET /admin/commissions/:id
  app.get(
    "/admin/commissions/:id",
    adminAuth,
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const commission = await adminCommissionController.getCommissionById(params.id);
        return reply.send({ success: true, data: commission });
      } catch (error) {
        return handleAdminCommissionError(reply, error);
      }
    },
  );
}

function handleAdminCommissionError(
  reply: any,
  error: unknown,
) {
  if (!(error instanceof Error)) {
    return reply.code(500).send({
      success: false,
      error: "INTERNAL_SERVER_ERROR",
    });
  }

  const statusCode = error.message === "INVALID_COMMISSION_ID" ? 400
    : error.message === "COMMISSION_NOT_FOUND" ? 404
    : 500;
  return reply.code(statusCode).send({
    success: false,
    error: statusCode === 500 ? "INTERNAL_SERVER_ERROR" : error.message,
  });
}