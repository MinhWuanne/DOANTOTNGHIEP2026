
import {
    AccountPlatform,
} from "../../generated/prisma/enums.js";

import {
    complaintService,
} from "../../services/complaint/complaint.service.js";

import {
    complaintAttachmentService,
} from "../../services/complaint/complaint-attachment.service.js";

export interface CreateComplaintRequest {
    category: string;
    subject: string;
    content: string;
    details?: Record<string, string>;
}

export class ComplaintController {
    async listMemberReferences(accountId: string, platform: AccountPlatform, category: string, subject?: string) {
        return complaintService.listMemberReferences(accountId, platform, category, subject);
    }

    async create(
        accountId: string,
        platform: AccountPlatform,
        input: CreateComplaintRequest,
    ) {
        return complaintService.create({
            accountId,
            platform,
            category: input.category,
            subject: input.subject,
            content: input.content,
            details: input.details,
        });
    }

    async listOwn(
        accountId: string,
        platform: AccountPlatform,
    ) {
        return complaintService.listOwn(
            accountId,
            platform,
        );
    }

    async getOwn(
        accountId: string,
        platform: AccountPlatform,
        complaintId: string,
    ) {
        return complaintService.getOwn(
            accountId,
            platform,
            complaintId,
        );
    }

    async sendCustomerMessage(
        complaintId: string,
        accountId: string,
        platform: AccountPlatform,
        input: {
            content: string;
        },
    ) {
        return complaintService.sendCustomerMessage(
            complaintId,
            accountId,
            platform,
            input.content,
        );
    }

    async sendCustomerMessageWithAttachment(
        complaintId: string,
        accountId: string,
        platform: AccountPlatform,
        input: {
            content: string;
            originalName: string;
            mimeType: string;
            buffer: Buffer;
        },
    ) {
        const attachment =
            await complaintAttachmentService.store({
                originalName: input.originalName,
                mimeType: input.mimeType,
                buffer: input.buffer,
            });

        try {
            return await complaintService.sendCustomerMessageWithAttachment(
                complaintId,
                accountId,
                platform,
                input.content,
                attachment,
            );
        } catch (error) {
            // Also clean up failures that occur before the service transaction.
            try {
                await complaintAttachmentService.remove(attachment.storageKey);
            } catch (cleanupError) {
                throw new AggregateError(
                    [error, cleanupError],
                    "COMPLAINT_ATTACHMENT_SEND_AND_CLEANUP_FAILED",
                );
            }
            throw error;
        }
    }

    async sendAdminMessageWithAttachment(
        complaintId: string,
        actorAdminId: string,
        input: {
            content: string;
            originalName: string;
            mimeType: string;
            buffer: Buffer;
        },
    ) {
        const attachment =
            await complaintAttachmentService.store({
                originalName: input.originalName,
                mimeType: input.mimeType,
                buffer: input.buffer,
            });

        try {
            return await complaintService.sendAdminMessageWithAttachment(
                complaintId,
                actorAdminId,
                input.content,
                attachment,
            );
        } catch (error) {
            // Also clean up failures that occur before the service transaction.
            try {
                await complaintAttachmentService.remove(attachment.storageKey);
            } catch (cleanupError) {
                throw new AggregateError(
                    [error, cleanupError],
                    "COMPLAINT_ATTACHMENT_SEND_AND_CLEANUP_FAILED",
                );
            }
            throw error;
        }
    }

    async downloadCustomerAttachment(
        attachmentId: string,
        accountId: string,
        platform: AccountPlatform,
    ) {
        return complaintService.getCustomerAttachment(
            attachmentId,
            accountId,
            platform,
        );
    }

    async downloadAdminAttachment(
        attachmentId: string,
        adminId: string,
    ) {
        return complaintService.getAdminAttachment(
            attachmentId,
            adminId,
        );
    }

    async listAdmin(input: {
        adminId: string;
        status?: string;
        category?: string;
        search?: string;
        page?: number;
        pageSize?: number;
    }) {
        return complaintService.listAdmin(input);
    }

    async getAdmin(complaintId: string, adminId: string) {
        return complaintService.getAdmin(complaintId, adminId);
    }

    async assignAdmin(
        complaintId: string,
        adminId: string,
        actorAdminId: string,
    ) {
        return complaintService.assignAdmin(
            complaintId,
            adminId,
            actorAdminId,
        );
    }

    async transferAdmin(complaintId: string, targetAdminId: string, actorAdminId: string) {
        return complaintService.transferAdmin(complaintId, targetAdminId, actorAdminId);
    }

    async unassignAdmin(complaintId: string, targetAdminId: string, actorAdminId: string) {
        return complaintService.unassignAdmin(complaintId, targetAdminId, actorAdminId);
    }

    async sendAdminMessage(
        complaintId: string,
        actorAdminId: string,
        input: {
            content: string;
            messageType?: "MESSAGE" | "INTERNAL_NOTE";
        },
    ) {
        return complaintService.sendAdminMessage(
            complaintId,
            actorAdminId,
            input.content,
            input.messageType,
        );
    }

    async recallAdminMessage(
        complaintId: string,
        messageId: string,
        actorAdminId: string,
    ) {
        return complaintService.recallAdminMessage(
            complaintId,
            messageId,
            actorAdminId,
        );
    }

    async updateStatus(
        complaintId: string,
        actorAdminId: string,
        input: {
            status: "IN_PROGRESS" | "RESOLVED" | "REJECTED";
            resolutionReason?: string;
            resolutionDetails?: {
                outcomeCode: string;
                outcomeLabel: string;
                executionStatus: "PENDING" | "COMPLETED";
                resultSummary: string;
                memberMessage: string;
                internalNote?: string;
            };
        },
    ) {
        return complaintService.updateStatus(
            complaintId,
            actorAdminId,
            input.status,
            input.resolutionReason,
            input.resolutionDetails,
        );
    }

}

export const complaintController =
    new ComplaintController();
