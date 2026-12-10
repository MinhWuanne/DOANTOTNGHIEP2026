
import {
  FastifyInstance,
} from "fastify";

import {
  complaintController,
} from "../../controllers/complaint/complaint.controller.js";

import { complaintService } from "../../services/complaint/complaint.service.js";

import {
  authMiddleware,
} from "../../middlewares/auth/auth.middleware.js";

import {
  adminAuthMiddleware,
} from "../../middlewares/admin/admin-auth.middleware.js";

import {
  adminOnlyMiddleware,
} from "../../middlewares/admin/admin-only.middleware.js";

export async function complaintRoutes(
  app: FastifyInstance,
) {
  // POST /complaints
  app.post(
    "/complaints",
    {
      preHandler: [authMiddleware],
    },
    async (request, reply) => {
      try {
        const auth = request.auth!;

        const body = request.body as {
          category: string;
          subject: string;
          content: string;
          details?: Record<string, string>;
        };

        const complaint =
          await complaintController.create(
            auth.accountId,
            auth.platform,
            {
              category: body?.category,
              subject: body?.subject,
              content: body?.content,
              details: body?.details,
            },
          );

        return reply.code(201).send({
          success: true,
          data: complaint,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // GET /complaints
  app.get(
    "/complaints",
    {
      preHandler: [authMiddleware],
    },
    async (request, reply) => {
      try {
        const auth = request.auth!;

        const complaints =
          await complaintController.listOwn(
            auth.accountId,
            auth.platform,
          );

        return reply.send({
          success: true,
          data: complaints,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // GET /complaints/context?category=ORDER
  // Return only records owned by the authenticated account.
  app.get(
    "/complaints/context",
    { preHandler: [authMiddleware] },
    async (request, reply) => {
      try {
        const auth = request.auth!;
        const query = request.query as { category?: string; subject?: string };
        if (!query.category || !["ORDER", "PAYMENT", "RETURN", "WALLET", "COMMISSION", "WITHDRAWAL", "REF", "ACCOUNT", "FEEDBACK", "OTHER"].includes(query.category)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_INVALID_CATEGORY" });
        }
        const references = await complaintController.listMemberReferences(auth.accountId, auth.platform, query.category, query.subject);
        return reply.send({ success: true, data: references });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // GET /complaints/attachments/:attachmentId
  app.get(
    "/complaints/attachments/:attachmentId",
    {
      preHandler: [authMiddleware],
    },
    async (request, reply) => {
      try {
        const auth = request.auth!;
        const params = request.params as {
          attachmentId: string;
        };

        if (!/^[1-9]\d*$/.test(params.attachmentId)) {
          return reply.code(400).send({
            success: false,
            error: "COMPLAINT_INVALID_ID",
          });
        }

        const attachment =
          await complaintController.downloadCustomerAttachment(
            params.attachmentId,
            auth.accountId,
            auth.platform,
          );

        const fallbackName = attachment.originalName
          .replace(/[^\x20-\x7E]/g, "_")
          .replace(/["\\]/g, "_");

        return reply
          .type(attachment.mimeType)
          .header("X-Content-Type-Options", "nosniff")
          .header("Cache-Control", "private, no-store")
          .header(
            "Content-Disposition",
            `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
          )
          .send(attachment.buffer);
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // GET /admin/complaints/attachments/:attachmentId
  app.get(
    "/admin/complaints/attachments/:attachmentId",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const auth = request.adminAuth!;
        const params = request.params as {
          attachmentId: string;
        };

        if (!/^[1-9]\d*$/.test(params.attachmentId)) {
          return reply.code(400).send({
            success: false,
            error: "COMPLAINT_INVALID_ID",
          });
        }

        const attachment =
          await complaintController.downloadAdminAttachment(
            params.attachmentId,
            auth.adminId,
          );

        const fallbackName = attachment.originalName
          .replace(/[^\x20-\x7E]/g, "_")
          .replace(/["\\]/g, "_");

        return reply
          .type(attachment.mimeType)
          .header("X-Content-Type-Options", "nosniff")
          .header("Cache-Control", "private, no-store")
          .header(
            "Content-Disposition",
            `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
          )
          .send(attachment.buffer);
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // GET /complaints/:id
  app.get(
    "/complaints/:id",
    {
      preHandler: [authMiddleware],
    },
    async (request, reply) => {
      try {
        const auth = request.auth!;
        const params = request.params as {
          id: string;
        };

        if (!/^\d+$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        const complaint =
          await complaintController.getOwn(
            auth.accountId,
            auth.platform,
            params.id,
          );

        return reply.send({
          success: true,
          data: complaint,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // POST /complaints/:id/messages
  app.post(
    "/complaints/:id/messages",
    {
      preHandler: [authMiddleware],
    },
    async (request, reply) => {
      try {
        const auth = request.auth!;
        const params = request.params as {
          id: string;
        };
        const body = request.body as {
          content?: string;
        };

        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        if (
          typeof body?.content !== "string" ||
          !body.content.trim() ||
          body.content.trim().length > 10000
        ) {
          return reply.code(400).send({
            success: false,
            error: "COMPLAINT_INVALID_CONTENT",
          });
        }

        const message =
          await complaintController.sendCustomerMessage(
            params.id,
            auth.accountId,
            auth.platform,
            {
              content: body.content,
            },
          );

        return reply.code(201).send({
          success: true,
          data: message,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // POST /complaints/:id/messages/attachment
  app.post(
    "/complaints/:id/messages/attachment",
    {
      preHandler: [authMiddleware],
    },
    async (request, reply) => {
      try {
        const auth = request.auth!;
        const params = request.params as { id: string };

        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        const input = await readComplaintMultipart(request);

        const message =
          await complaintController.sendCustomerMessageWithAttachment(
            params.id,
            auth.accountId,
            auth.platform,
            input,
          );

        return reply.code(201).send({
          success: true,
          data: message,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // GET /admin/complaints
  app.get(
    "/admin/complaints",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const query = request.query as {
          status?: string;
          category?: string;
          search?: string;
          page?: string;
          pageSize?: string;
        };

        const parseOptionalInteger = (
          value: string | undefined,
        ): number | undefined => {
          if (value === undefined) {
            return undefined;
          }

          if (!/^\d+$/.test(value)) {
            throw new Error("COMPLAINT_INVALID_PAGINATION");
          }

          const parsed = Number(value);

          if (!Number.isSafeInteger(parsed)) {
            throw new Error("COMPLAINT_INVALID_PAGINATION");
          }

          return parsed;
        };

        const auth = request.adminAuth!;
        const result = await complaintController.listAdmin({
          adminId: auth.adminId,
          status: query.status,
          category: query.category,
          search: query.search,
          page: parseOptionalInteger(query.page),
          pageSize: parseOptionalInteger(query.pageSize),
        });

        return reply.send({
          success: true,
          data: result,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // GET /admin/complaints/:id
  app.get(
    "/admin/complaints/:id",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
        };

        if (!/^\d+$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        const auth = request.adminAuth!;
        const complaint =
          await complaintController.getAdmin(params.id, auth.adminId);

        return reply.send({
          success: true,
          data: complaint,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  app.post(
    "/admin/complaints/:id/withdrawal/action",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { withdrawalId?: string; action?: string; note?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.withdrawalId !== "string" || !/^[1-9]\d*$/.test(body.withdrawalId) || !["APPROVE", "REJECT", "COMPLETE"].includes(body?.action ?? "")) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_WITHDRAWAL_ACTION_INVALID" });
        }
        if (body.action === "REJECT" && (typeof body.note !== "string" || !body.note.trim())) {
          return reply.code(400).send({ success: false, error: "WITHDRAWAL_REJECTION_REASON_REQUIRED" });
        }
        const result = await complaintService.executeWithdrawalActionFromComplaint(
          params.id,
          request.adminAuth!.adminId,
          body.withdrawalId,
          body.action as "APPROVE" | "REJECT" | "COMPLETE",
          body.note,
        );
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.get(
    "/admin/complaints/:id/commission-candidates",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        if (!/^[1-9]\d*$/.test(params.id)) return reply.code(400).send({ success: false, error: "COMPLAINT_INVALID_ID" });
        const result = await complaintService.getMissingCommissionOrders(params.id, request.adminAuth!.adminId);
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.post(
    "/admin/complaints/:id/commission/create",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { orderId?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.orderId !== "string" || !/^[1-9]\d*$/.test(body.orderId)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_COMMISSION_ORDER_REQUIRED" });
        }
        const result = await complaintService.createMissingCommissionFromComplaint(params.id, request.adminAuth!.adminId, body.orderId);
        return reply.code(201).send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.post(
    "/admin/complaints/:id/commission/approve",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { commissionId?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.commissionId !== "string" || !/^[1-9]\d*$/.test(body.commissionId)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_COMMISSION_NOT_FOUND" });
        }
        const result = await complaintService.approveCommissionFromComplaint(params.id, request.adminAuth!.adminId, body.commissionId);
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.post(
    "/admin/complaints/:id/commission/pay",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { commissionId?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.commissionId !== "string" || !/^[1-9]\d*$/.test(body.commissionId)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_COMMISSION_NOT_FOUND" });
        }
        const result = await complaintService.payCommissionFromComplaint(params.id, request.adminAuth!.adminId, body.commissionId);
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  // Complaint-linked business actions: assignment is enforced in the service.
  app.patch(
    "/admin/complaints/:id/account-profile",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = (request.body ?? {}) as { fullName?: string; email?: string; phone?: string };
        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_INVALID_ID" });
        }
        if ([body?.fullName, body?.email, body?.phone].some((value) => value !== undefined && typeof value !== "string")) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_ACCOUNT_PROFILE_INVALID" });
        }
        const result = await complaintService.updateAccountProfileFromComplaint(
          params.id,
          request.adminAuth!.adminId,
          body,
        );
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.patch(
    "/admin/complaints/:id/account-action",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { action?: string };
        if (!/^[1-9]\d*$/.test(params.id) || !["LOCK", "UNLOCK"].includes(body?.action ?? "")) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_ACCOUNT_ACTION_INVALID" });
        }
        const result = await complaintService.executeAccountStatusAction(params.id, request.adminAuth!.adminId, body.action as "LOCK" | "UNLOCK");
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.patch(
    "/admin/complaints/:id/order-action",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { status?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.status !== "string") {
          return reply.code(400).send({ success: false, error: "COMPLAINT_ORDER_ACTION_INVALID" });
        }
        const result = await complaintService.executeOrderStatusAction(params.id, request.adminAuth!.adminId, body.status);
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.post(
    "/admin/complaints/:id/payment/approve",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { bankTransactionId?: string; note?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.bankTransactionId !== "string" || !/^[1-9]\d*$/.test(body.bankTransactionId)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_PAYMENT_REFERENCE_REQUIRED" });
        }
        const result = await complaintService.approvePaymentFromComplaint(params.id, request.adminAuth!.adminId, body.bankTransactionId, body.note);
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  app.post(
    "/admin/complaints/:id/payment/reject",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { note?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.note !== "string" || !body.note.trim()) {
          return reply.code(400).send({ success: false, error: "PAYMENT_INSTRUCTION_REJECTION_REASON_REQUIRED" });
        }
        const result = await complaintService.rejectTopUpFromComplaint(params.id, request.adminAuth!.adminId, body.note.trim());
        return reply.send({ success: true, data: result });
      } catch (error) { return handleComplaintError(reply, error); }
    },
  );

  // POST /admin/complaints/:id/assignments
  app.post(
    "/admin/complaints/:id/assignments",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
        };

        const body = request.body as {
          adminId?: string | number;
        };

        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        if (
          !(
            typeof body?.adminId === "string" &&
            /^[1-9]\d*$/.test(body.adminId)
          ) &&
          !(
            typeof body?.adminId === "number" &&
            Number.isSafeInteger(body.adminId) &&
            body.adminId > 0
          )
        ) {
          return reply.code(400).send({
            success: false,
            error: "COMPLAINT_INVALID_ID",
          });
        }

        const auth = request.adminAuth!;

        const assignment =
          await complaintController.assignAdmin(
            params.id,
            String(body.adminId),
            auth.adminId,
          );

        return reply.code(201).send({
          success: true,
          data: assignment,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // POST /admin/complaints/:id/transfer
  app.post(
    "/admin/complaints/:id/transfer",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { adminId?: string };
        if (!/^[1-9]\d*$/.test(params.id) || typeof body?.adminId !== "string" || !/^[1-9]\d*$/.test(body.adminId)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_INVALID_ID" });
        }
        const auth = request.adminAuth!;
        const result = await complaintController.transferAdmin(params.id, body.adminId, auth.adminId);
        return reply.send({ success: true, data: result });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // DELETE /admin/complaints/:id/assignments/:adminId
  app.delete(
    "/admin/complaints/:id/assignments/:adminId",
    { preHandler: [adminAuthMiddleware, adminOnlyMiddleware] },
    async (request, reply) => {
      try {
        const params = request.params as { id: string; adminId: string };
        if (!/^[1-9]\d*$/.test(params.id) || !/^[1-9]\d*$/.test(params.adminId)) {
          return reply.code(400).send({ success: false, error: "COMPLAINT_INVALID_ID" });
        }
        const auth = request.adminAuth!;
        const result = await complaintController.unassignAdmin(params.id, params.adminId, auth.adminId);
        return reply.send({ success: true, data: result });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // POST /admin/complaints/:id/messages
  app.post(
    "/admin/complaints/:id/messages",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
        };

        const body = request.body as {
          content?: string;
          messageType?: string;
        };

        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        if (
          typeof body?.content !== "string" ||
          (
            body.messageType !== undefined &&
            body.messageType !== "MESSAGE" &&
            body.messageType !== "INTERNAL_NOTE"
          )
        ) {
          return reply.code(400).send({
            success: false,
            error: "COMPLAINT_INVALID_CONTENT",
          });
        }

        const auth = request.adminAuth!;

        const message =
          await complaintController.sendAdminMessage(
            params.id,
            auth.adminId,
            {
              content: body.content,
              messageType:
                body.messageType as
                | "MESSAGE"
                | "INTERNAL_NOTE"
                | undefined,
            },
          );

        return reply.code(201).send({
          success: true,
          data: message,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // DELETE /admin/complaints/:id/messages/:messageId
  app.delete(
    "/admin/complaints/:id/messages/:messageId",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
          messageId: string;
        };

        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        if (!/^[1-9]\d*$/.test(params.messageId)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_MESSAGE_ID",
          });
        }

        const auth = request.adminAuth!;

        const result =
          await complaintController.recallAdminMessage(
            params.id,
            params.messageId,
            auth.adminId,
          );

        return reply.code(200).send({
          success: true,
          data: result,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // POST /admin/complaints/:id/messages/attachment
  app.post(
    "/admin/complaints/:id/messages/attachment",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const auth = request.adminAuth!;
        const params = request.params as { id: string };

        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        const input = await readComplaintMultipart(request);

        const message =
          await complaintController.sendAdminMessageWithAttachment(
            params.id,
            auth.adminId,
            input,
          );

        return reply.code(201).send({
          success: true,
          data: message,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

  // PATCH /admin/complaints/:id/status
  app.patch(
    "/admin/complaints/:id/status",
    {
      preHandler: [
        adminAuthMiddleware,
        adminOnlyMiddleware,
      ],
    },
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
        };

        const body = (request.body ?? {}) as {
          status?: string;
          resolutionReason?: string;
          resolutionDetails?: {
            outcomeCode: string;
            outcomeLabel: string;
            executionStatus: "PENDING" | "COMPLETED";
            resultSummary: string;
            memberMessage: string;
            internalNote?: string;
          };
        };

        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_COMPLAINT_ID",
          });
        }

        if (
          body?.status !== "IN_PROGRESS" &&
          body?.status !== "RESOLVED" &&
          body?.status !== "REJECTED"
        ) {
          return reply.code(400).send({
            success: false,
            error: "COMPLAINT_INVALID_STATUS",
          });
        }

        if (
          body.resolutionReason !== undefined &&
          typeof body.resolutionReason !== "string"
        ) {
          return reply.code(400).send({
            success: false,
            error: "COMPLAINT_RESOLUTION_REASON_REQUIRED",
          });
        }

        const auth = request.adminAuth!;

        const complaint =
          await complaintController.updateStatus(
            params.id,
            auth.adminId,
            {
              status: body.status,
              resolutionReason: body.resolutionReason,
              resolutionDetails: body.resolutionDetails,
            },
          );

        return reply.send({
          success: true,
          data: complaint,
        });
      } catch (error) {
        return handleComplaintError(reply, error);
      }
    },
  );

}


async function readComplaintMultipart(request: any): Promise<{
  content: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
}> {
  let content = "";
  let file: {
    originalName: string;
    mimeType: string;
    buffer: Buffer;
  } | null = null;

  for await (const part of request.parts()) {
    if (part.type === "file") {
      if (file) {
        throw new Error("COMPLAINT_ATTACHMENT_INVALID_TYPE");
      }

      file = {
        originalName: part.filename,
        mimeType: part.mimetype,
        buffer: await part.toBuffer(),
      };
    } else if (part.fieldname === "content") {
      if (typeof part.value !== "string") {
        throw new Error("COMPLAINT_INVALID_CONTENT");
      }

      content = part.value;
    }
  }

  if (!file || file.buffer.length === 0) {
    throw new Error("COMPLAINT_ATTACHMENT_EMPTY_FILE");
  }

  const normalizedContent = content.trim();

  if (normalizedContent.length > 10000) {
    throw new Error("COMPLAINT_INVALID_CONTENT");
  }

  return {
    // Empty content is valid when an attachment is present.
    // The service supplies a default message for attachment-only replies.
    content: normalizedContent,
    ...file,
  };
}


function handleComplaintError(
  reply: any,
  error: unknown,
) {
  if (!(error instanceof Error)) {
    return reply.code(500).send({
      success: false,
      error: "INTERNAL_SERVER_ERROR",
    });
  }

  const statusMap: Record<string, number> = {
    COMPLAINT_NOT_FOUND: 404,

    COMPLAINT_REFERRAL_COMPLAINT_DISABLED: 403,
    COMPLAINT_INVALID_SUBJECT: 400,
    COMPLAINT_INVALID_CONTENT: 400,
    COMPLAINT_INVALID_CATEGORY: 400,
    COMPLAINT_REFERENCE_NOT_OWNED: 403,
    COMPLAINT_REFERENCE_REQUIRED: 400,
    COMPLAINT_RETURN_REFERENCE_REQUIRED: 400,
    COMPLAINT_TOPUP_OUTSIDE_SUPPORT_WINDOW: 400,
    COMPLAINT_ORDER_ALREADY_DELIVERED: 400,
    COMPLAINT_ORDER_NOT_DELIVERED: 400,
    INVALID_COMPLAINT_ID: 400,

    COMPLAINT_PLATFORM_NOT_ALLOWED: 403,
    COMPLAINT_ACCOUNT_NOT_ALLOWED: 403,
    COMPLAINT_INVALID_STATUS: 400,
    COMPLAINT_INVALID_PAGINATION: 400,

    COMPLAINT_INVALID_ID: 400,
    COMPLAINT_ALREADY_CLOSED: 409,
    COMPLAINT_ADMIN_ALREADY_ASSIGNED: 409,
    COMPLAINT_MAX_ASSIGNEES_REACHED: 409,
    COMPLAINT_ASSIGNEE_NOT_ACTIVE: 400,
    COMPLAINT_ACTOR_NOT_ACTIVE: 403,

    COMPLAINT_INVALID_MESSAGE_TYPE: 400,
    COMPLAINT_ADMIN_NOT_ASSIGNED: 403,
    COMPLAINT_LAST_ASSIGNEE_REQUIRED: 409,

    COMPLAINT_MESSAGE_NOT_FOUND: 404,
    COMPLAINT_MESSAGE_NOT_RECALLABLE: 400,
    COMPLAINT_MESSAGE_NOT_OWNED: 403,
    COMPLAINT_MESSAGE_RECALL_WINDOW_EXPIRED: 400,

    COMPLAINT_RESOLUTION_REASON_REQUIRED: 400,
    COMPLAINT_WALLET_ADJUSTMENT_PENDING: 409,
    COMPLAINT_WALLET_ADJUSTMENT_STATE_INVALID: 409,
    COMPLAINT_COMMISSION_PENDING: 409,
    COMPLAINT_WITHDRAWAL_PENDING: 409,
    COMPLAINT_PAYMENT_PENDING: 409,
    COMPLAINT_ORDER_RESOLUTION_REQUIRED: 409,
    COMPLAINT_ORDER_OPERATION_PENDING: 409,
    COMPLAINT_ORDER_RESOLUTION_INVALID: 409,
    COMPLAINT_ORDER_RESOLUTION_STATUS_MISMATCH: 400,
    COMPLAINT_RETURN_USES_DEDICATED_WORKFLOW: 400,
    COMPLAINT_WALLET_ADJUSTMENT_NOT_COMPLETED: 409,
    COMPLAINT_COMMISSION_NOT_FOUND: 404,
    COMPLAINT_COMMISSION_CREATION_NOT_ALLOWED: 400,
    COMPLAINT_COMMISSION_ORDER_REQUIRED: 400,
    COMPLAINT_COMMISSION_ORDER_NOT_OWNED: 403,
    COMPLAINT_COMMISSION_ORDER_NOT_ELIGIBLE: 409,
    COMMISSION_ALREADY_EXISTS: 409,
    COMMISSION_NOT_FOUND: 404,
    COMMISSION_NOT_ELIGIBLE: 409,
    INVALID_COMMISSION_STATUS_TRANSITION: 409,
    DIRECT_REFERRER_NOT_FOUND: 409,
    FRANCHISE_NOT_ACTIVE: 409,
    COMMISSION_RULE_NOT_FOUND: 409,
    COMPLAINT_COMMISSION_NOT_COMPLETED: 409,
    COMPLAINT_WITHDRAWAL_NOT_FOUND: 404,
    COMPLAINT_WITHDRAWAL_NOT_COMPLETED: 409,
    COMPLAINT_WITHDRAWAL_EXTERNAL_OPERATION_REQUIRED: 409,
    COMPLAINT_WITHDRAWAL_MUST_REMAIN_IN_PROGRESS: 409,
    COMPLAINT_COMMISSION_EXTERNAL_OPERATION_REQUIRED: 409,
    COMPLAINT_WITHDRAWAL_ACTION_INVALID: 400,
    WITHDRAWAL_NOT_FOUND: 404,
    INVALID_WITHDRAWAL_STATUS_TRANSITION: 409,
    INVALID_WALLET_RESERVED_BALANCE: 409,
    WITHDRAWAL_REJECTION_REASON_REQUIRED: 400,
    INSUFFICIENT_RESERVED_BALANCE: 409,
    BANK_ACCOUNT_NOT_FOUND: 404,
    INVALID_BANK_ACCOUNT_OWNER: 400,
    BANK_ACCOUNT_NOT_ACTIVE: 409,
    BANK_ACCOUNT_NOT_BELONG_TO_ACCOUNT: 403,
    BANK_SELF_TRANSFER_NOT_ALLOWED: 400,
    SHOP_BANK_ACCOUNT_NOT_FOUND: 409,
    SOURCE_TYPE_PLATFORM_MISMATCH: 400,
    INVALID_COMMISSION_BASE: 400,
    COMPLAINT_PAYMENT_EXTERNAL_OPERATION_REQUIRED: 409,
    COMPLAINT_PAYMENT_NOT_CONFIRMED: 409,
    COMPLAINT_PAYMENT_NOT_REJECTED: 409,
    COMPLAINT_ORDER_EXTERNAL_OPERATION_REQUIRED: 409,
    COMPLAINT_ORDER_DELIVERY_NOT_CONFIRMED: 409,
    COMPLAINT_ORDER_MUST_REMAIN_IN_PROGRESS: 409,
    COMPLAINT_CATEGORY_MISMATCH: 400,
    COMPLAINT_ORDER_REFERENCE_REQUIRED: 400,
    COMPLAINT_ORDER_ACTION_INVALID: 400,
    COMPLAINT_ORDER_NOT_FOUND: 404,
    COMPLAINT_ORDER_CANCELLATION_REQUIRES_CARRIER_RETURN: 409,
    COMPLAINT_ORDER_REFUND_REQUIRED_BEFORE_CANCEL: 409,
    ADMIN_NOT_FOUND: 404,
    WALLET_NOT_FOUND: 404,
    COMPLAINT_ACCOUNT_ACTION_INVALID: 400,
    COMPLAINT_ACCOUNT_PROFILE_FIELDS_REQUIRED: 400,
    COMPLAINT_ACCOUNT_PROFILE_INVALID: 400,
    COMPLAINT_ACCOUNT_CONTACT_DUPLICATE: 409,
    COMPLAINT_ACCOUNT_PROFILE_NOT_UPDATED: 409,
    COMPLAINT_ACCOUNT_ACCESS_NOT_RESTORED: 409,
    ACCOUNT_NOT_FOUND: 404,
    ACCOUNT_NOT_ACTIVE: 409,
    ACCOUNT_NOT_LOCKED: 409,
    ACCOUNT_STATUS_CHANGED_CONCURRENTLY: 409,
    ACCOUNT_FRANCHISE_RESTRICTION_ACTIVE: 409,
    COMPLAINT_PAYMENT_REFERENCE_REQUIRED: 400,
    COMPLAINT_PAYMENT_NOT_FOUND: 404,
    PAYMENT_INSTRUCTION_TYPE_UNSUPPORTED: 400,
    PAYMENT_INSTRUCTION_NOT_ACTIVE: 409,
    PAYMENT_INSTRUCTION_NOT_FOUND: 404,
    BANK_TRANSACTION_NOT_FOUND: 404,
    BANK_TRANSACTION_ALREADY_PROCESSED: 409,
    BANK_TRANSACTION_RECIPIENT_MISMATCH: 409,
    BANK_TRANSACTION_AMOUNT_MISMATCH: 409,
    BANK_TRANSACTION_AFTER_EXPIRY: 409,
    ORDER_ALREADY_PAID: 409,
    ORDER_CANCELLED: 409,
    INSUFFICIENT_SHOP_BANK_BALANCE: 409,
    INVALID_ORDER_STATUS_TRANSITION: 409,
    ORDER_STATUS_CHANGED_CONCURRENTLY: 409,
    INSUFFICIENT_AVAILABLE_STOCK: 409,
    INSUFFICIENT_RESERVED_STOCK: 409,
    ONLINE_PAYMENT_NOT_SUPPORTED: 400,
    BANK_TRANSACTION_TYPE_INVALID: 400,
    BANK_TRANSACTION_NOT_TRANSFER: 400,
    BANK_TRANSACTION_CONTENT_REQUIRED: 400,
    BANK_TRANSACTION_REQUIRED: 400,
    ORDER_NOT_PAYABLE: 409,
    ORDER_PAYMENT_METHOD_MISMATCH: 409,
    ORDER_STATE_CHANGED: 409,
    ORDER_PROCESSING_FAILED: 409,
    UNSUPPORTED_PAYMENT_INSTRUCTION_TYPE: 400,
    ORDER_NOT_FOUND: 404,
    COMMISSION_RETURN_REQUEST_PENDING: 409,
    BANK_TRANSACTION_DESCRIPTION_MISMATCH: 409,
    PAYMENT_INSTRUCTION_OUTSIDE_SUPPORT_WINDOW: 409,
    PAYMENT_INSTRUCTION_REJECTION_REASON_REQUIRED: 400,
    COMPLAINT_ATTACHMENT_NOT_FOUND: 404,
    COMPLAINT_ATTACHMENT_INVALID_NAME: 400,
    COMPLAINT_ATTACHMENT_EMPTY_FILE: 400,
    COMPLAINT_ATTACHMENT_TOO_LARGE: 400,
    COMPLAINT_ATTACHMENT_INVALID_TYPE: 400,
    COMPLAINT_ATTACHMENT_INVALID_STORAGE_KEY: 400,

    FST_REQ_FILE_TOO_LARGE: 400,
    FST_FILES_LIMIT: 400,
    FST_PARTS_LIMIT: 400,
    FST_FIELDS_LIMIT: 400,
  };

  const statusCode =
    statusMap[error.message] ?? 500;

  return reply.code(statusCode).send({
    success: false,
    error:
      statusCode === 500
        ? "INTERNAL_SERVER_ERROR"
        : error.message,
  });
}


