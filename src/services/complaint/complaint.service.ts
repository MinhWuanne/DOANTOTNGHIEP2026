
import { randomUUID } from "node:crypto";

import {
    AdminRole,
    AdminStatus,
    ComplaintActorType,
    ComplaintCategory,
    ComplaintMessageType,
    ComplaintStatus,
    AccountPlatform,
    CommissionSourceType,
} from "../../generated/prisma/enums.js";

import { prisma } from "../../lib/prisma.js";
import { OrderStatus } from "../../generated/prisma/enums.js";
import { orderService } from "../order/order.service.js";
import { paymentInstructionService } from "../payment/payment-instruction.service.js";
import { commissionService } from "../commission/commission.service.js";
import { demoClockService } from "../demo-clock/demo-clock.service.js";
import { withdrawalService } from "../wallet/withdrawal.service.js";
import { publishNotification, publishAccountNotification } from "../notification/notification-publisher.service.js";

import {
    complaintAttachmentService,
    type StoredComplaintAttachment,
} from "./complaint-attachment.service.js";

const RESPONSE_SLA_HOURS = 24;
const MAX_SUBJECT_LENGTH = 200;
const MAX_CONTENT_LENGTH = 10000;

export interface CreateComplaintInput {
    accountId: string | number | bigint;
    platform: AccountPlatform;
    category: string;
    subject: string;
    content: string;
    details?: Record<string, string>;
}

export interface SendComplaintMessageWithAttachmentInput {
    complaintId: string | number | bigint;
    actorId: string | number | bigint;
    content: string;
    attachment: StoredComplaintAttachment;
}

export class ComplaintService {
    private generateTicketCode(): string {
        const timestamp = Date.now().toString(36).toUpperCase();
        const randomPart = randomUUID()
            .replace(/-/g, "")
            .slice(0, 8)
            .toUpperCase();

        return `KN-${timestamp}-${randomPart}`;
    }

    private validateCustomerPlatform(
        platform: AccountPlatform,
    ): void {
        if (
            platform !== AccountPlatform.MEMBER &&
            platform !== AccountPlatform.FRANCHISE
        ) {
            throw new Error("COMPLAINT_PLATFORM_NOT_ALLOWED");
        }
    }

    async listMemberReferences(
        accountId: string | number | bigint,
        platform: AccountPlatform,
        category: string,
        subject?: string,
    ) {
        this.validateCustomerPlatform(platform);
        const id = BigInt(accountId);
        const account = await prisma.userAccount.findUnique({
            where: { id },
            select: { id: true, platform: true, status: true },
        });
        if (!account || account.platform !== platform || account.status !== "ACTIVE") {
            throw new Error("COMPLAINT_ACCOUNT_NOT_ALLOWED");
        }

        const limit = 50;
        const money = (value: { toString(): string }) => Number(value.toString()).toLocaleString("vi-VN");
        const dateTime = (value: Date) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(value);
        const statusLabel: Record<string, string> = { PENDING: "Đang chờ xử lý", APPROVED: "Đã duyệt", REJECTED: "Đã từ chối", COMPLETED: "Đã hoàn tất", REFUNDED: "Đã hoàn tiền", CONFIRMED: "Đã xác nhận", PROCESSING: "Đang xử lý", SHIPPING: "Đang giao hàng", SHIPPED: "Đang giao hàng", DELIVERED: "Đã giao hàng", CANCELLED: "Đã hủy", UNPAID: "Chưa thanh toán", PAID: "Đã thanh toán", WAITING: "Đang chờ thanh toán", PARTIALLY_PAID: "Đã nhận một phần", OVERPAID: "Đã nhận thừa", MANUAL_APPROVED: "Đã xác nhận thủ công", EXPIRED: "Đã hết hạn" };
        const walletTypeLabel: Record<string, string> = { TOP_UP: "Lệnh nạp tiền", COMMISSION: "Nhận hoa hồng", ORDER_PAYMENT: "Thanh toán đơn hàng", WITHDRAWAL: "Rút tiền", REFUND: "Hoàn tiền", ADJUSTMENT: "Điều chỉnh số dư" };

        if (category === "ORDER") {
            const where: any = { accountId: id, platform };
            // Tracking must include DELIVERED orders so the UI can route them
            // into a verification conversation instead of hiding them.
            if (subject === "Vấn đề khi nhận hàng") where.status = "DELIVERED";
            const rows = await prisma.order.findMany({
                where,
                orderBy: { createdAt: "desc" },
                take: limit,
                select: {
                    id: true,
                    orderNumber: true,
                    status: true,
                    paymentStatus: true,
                    paymentMethod: true,
                    totalAmount: true,
                    createdAt: true,
                    processingAt: true,
                    shippingAt: true,
                    shippedAt: true,
                    deliveredAt: true,
                    estimatedDeliveryAt: true,
                    commissionReviewUntil: true,
                    items: {
                        select: {
                            productName: true,
                            sku: true,
                            quantity: true,
                            unitPrice: true,
                            subtotal: true,
                        },
                    },
                },
            });
            return rows.map((row) => ({
                value: row.id.toString(),
                label: `Đơn hàng ${row.orderNumber} · ${money(row.totalAmount)} VNĐ · ${dateTime(row.createdAt)}`,
                status: ({
                    PENDING: "Chờ xác nhận",
                    CONFIRMED: "Đã xác nhận",
                    PROCESSING: "Đang chuẩn bị hàng",
                    SHIPPED: "Đang giao hàng",
                    DELIVERED: "Đã giao hàng",
                    CANCELLED: "Đã hủy",
                    RETURNED: "Đã hoàn trả",
                } as Record<string, string>)[row.status] ?? "Đang được cập nhật",
                statusCode: row.status,
                amount: row.totalAmount.toString(),
                occurredAt: row.createdAt.toISOString(),
                orderNumber: row.orderNumber,
                paymentStatus: row.paymentStatus,
                paymentMethod: row.paymentMethod,
                totalAmount: row.totalAmount.toString(),
                processingAt: row.processingAt?.toISOString() ?? "",
                shippingAt: row.shippingAt?.toISOString() ?? "",
                shippedAt: row.shippedAt?.toISOString() ?? "",
                deliveredAt: row.deliveredAt?.toISOString() ?? "",
                estimatedDeliveryAt: row.estimatedDeliveryAt?.toISOString() ?? "",
                commissionReviewUntil: row.commissionReviewUntil?.toISOString() ?? null,
                itemsSummary: row.items.map((item) => `${item.productName} × ${item.quantity}`).join(" · "),
            }));
        }
        if (category === "PAYMENT") {
            const isTopUpFlow = subject === "Kiểm tra nạp tiền";
            const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
            const rows = await prisma.paymentInstruction.findMany({
                where: {
                    accountId: id,
                    type: isTopUpFlow ? "WALLET_TOP_UP" : "ORDER_PAYMENT",
                    ...(isTopUpFlow ? { status: "WAITING", createdAt: { gte: cutoff } } : {}),
                },
                orderBy: { createdAt: "desc" }, take: limit,
                select: { id: true, type: true, status: true, expectedAmount: true, receivedAmount: true, transferContent: true, createdAt: true, order: { select: { orderNumber: true } } },
            });
            return rows.map((row) => { const amount = row.receivedAmount && row.receivedAmount.greaterThan(0) ? row.receivedAmount : row.expectedAmount; const label = row.order ? `Thanh toán đơn hàng ${row.order.orderNumber}` : "Lệnh nạp tiền"; return { value: row.id.toString(), label: `${label} · ${money(amount)} VNĐ · ${dateTime(row.createdAt)}`, status: statusLabel[row.status] ?? "Đang được cập nhật", amount: amount.toString(), occurredAt: row.createdAt.toISOString(), transferContent: row.transferContent }; });
        }
        if (category === "RETURN") {
            const rows = await prisma.returnRequest.findMany({
                where: { order: { accountId: id, platform } },
                orderBy: { requestedAt: "desc" }, take: limit,
                select: { id: true, status: true, requestedAt: true, order: { select: { orderNumber: true, totalAmount: true } } },
            });
            return rows.map((row) => ({ value: row.id.toString(), label: `Yêu cầu đổi trả đơn ${row.order.orderNumber} · ${money(row.order.totalAmount)} VNĐ · ${dateTime(row.requestedAt)}`, status: statusLabel[row.status] ?? "Đang được cập nhật", amount: row.order.totalAmount.toString(), occurredAt: row.requestedAt.toISOString() }));
        }
        if (category === "WALLET") {
            const rows = await prisma.walletTransaction.findMany({
                where: { wallet: { accountId: id } }, orderBy: { createdAt: "desc" }, take: limit,
                select: { id: true, type: true, amount: true, description: true, createdAt: true },
            });
            return rows.map((row) => ({ value: row.id.toString(), label: `${walletTypeLabel[row.type] ?? "Giao dịch ví"} · ${money(row.amount)} VNĐ · ${dateTime(row.createdAt)}`, amount: row.amount.toString(), occurredAt: row.createdAt.toISOString() }));
        }
        if (category === "WITHDRAWAL") {
            const rows = await prisma.withdrawalRequest.findMany({
                where: { wallet: { accountId: id } }, orderBy: { createdAt: "desc" }, take: limit,
                select: { id: true, amount: true, status: true, createdAt: true },
            });
            return rows.map((row) => ({ value: row.id.toString(), label: `Lệnh rút tiền · ${money(row.amount)} VNĐ · ${dateTime(row.createdAt)}`, status: statusLabel[row.status] ?? "Đang được cập nhật", statusCode: row.status, amount: row.amount.toString(), occurredAt: row.createdAt.toISOString() }));
        }
        if (category === "COMMISSION") {
            const rows = await prisma.commissionTransaction.findMany({
                where: { accountId: id, platform }, orderBy: { createdAt: "desc" }, take: limit,
                select: { id: true, amount: true, status: true, createdAt: true, order: { select: { orderNumber: true } } },
            });
            return rows.map((row) => ({ value: row.id.toString(), label: `Hoa hồng từ đơn ${row.order.orderNumber} · ${money(row.amount)} VNĐ · ${dateTime(row.createdAt)}`, status: statusLabel[row.status] ?? "Đang được cập nhật", statusCode: row.status, amount: row.amount.toString(), occurredAt: row.createdAt.toISOString() }));
        }
        // Referral ancestry and referral codes are private account metadata.
        // Complaint context must never disclose them to the referred member.
        if (category === "REF") return [];
        return [];
    }

    private async validateMemberReference(
        accountId: bigint,
        platform: AccountPlatform,
        category: string,
        reference: string,
        subject?: string,
    ) {
        if (!/^[1-9]\d*$/.test(reference)) throw new Error("COMPLAINT_REFERENCE_NOT_OWNED");
        const recordId = BigInt(reference);
        let exists = false;
        if (category === "ORDER") {
            const order = await prisma.order.findFirst({ where: { id: recordId, accountId, platform }, select: { id: true, status: true } });
            exists = !!order;
            // A tracking conversation is created only when the system says
            // DELIVERED but the member reports not having received the parcel.
            if (order && subject === "Theo dõi tiến trình đơn hàng" && order.status !== "DELIVERED") throw new Error("COMPLAINT_ORDER_NOT_DELIVERED");
            if (order && subject === "Vấn đề khi nhận hàng" && order.status !== "DELIVERED") throw new Error("COMPLAINT_ORDER_NOT_DELIVERED");
        } else if (category === "PAYMENT") {
            const instruction = await prisma.paymentInstruction.findFirst({ where: { id: recordId, accountId }, select: { id: true, type: true, status: true, createdAt: true } });
            exists = !!instruction;
            if (instruction && subject === "Kiểm tra nạp tiền") {
                const cutoff = Date.now() - 24 * 60 * 60 * 1000;
                if (instruction.type !== "WALLET_TOP_UP" || instruction.status !== "WAITING" || instruction.createdAt.getTime() < cutoff) {
                    throw new Error("COMPLAINT_TOPUP_OUTSIDE_SUPPORT_WINDOW");
                }
            } else if (instruction && instruction.type !== "ORDER_PAYMENT") {
                exists = false;
            }
        } else if (category === "RETURN") exists = !!(await prisma.returnRequest.findFirst({ where: { id: recordId, order: { accountId, platform } }, select: { id: true } }));
        else if (category === "WALLET") exists = !!(await prisma.walletTransaction.findFirst({ where: { id: recordId, wallet: { accountId } }, select: { id: true } }));
        else if (category === "WITHDRAWAL") exists = !!(await prisma.withdrawalRequest.findFirst({ where: { id: recordId, wallet: { accountId } }, select: { id: true } }));
        else if (category === "COMMISSION") exists = !!(await prisma.commissionTransaction.findFirst({ where: { id: recordId, accountId, platform }, select: { id: true } }));
        if (!exists) throw new Error("COMPLAINT_REFERENCE_NOT_OWNED");
    }

    async create(input: CreateComplaintInput) {
        this.validateCustomerPlatform(input.platform);

        const subject = input.subject?.trim();
        const content = input.content?.trim();
        const allowedDetailKeys = [
            "reference", "referenceLabel", "referenceStatus", "referenceCode",
            "amount", "occurredAt", "description",
            "orderNumber", "orderStatusCode", "orderPaymentStatus", "orderPaymentMethod",
            "orderCreatedAt", "orderProcessingAt", "orderShippingAt", "orderShippedAt",
            "orderDeliveredAt", "orderEstimatedDeliveryAt", "orderItemsSummary",
            "orderIssueType", "orderIssueItem", "orderIssueExpected", "orderIssueActual",
        ];
        const details = Object.fromEntries(
            Object.entries(input.details ?? {})
                .filter(([key, value]) => allowedDetailKeys.includes(key) && typeof value === "string")
                .map(([key, value]) => [key, value.trim().slice(0, 1000)])
                .filter(([, value]) => value.length > 0),
        );

        if (input.category === "REF") {
            throw new Error("COMPLAINT_REFERRAL_COMPLAINT_DISABLED");
        }

        const subjectCatalog: Record<string, string[]> = {
            ORDER: ["Theo dõi tiến trình đơn hàng", "Vấn đề khi nhận hàng", "Sai sót thông tin đơn hàng"],
            PAYMENT: ["Kiểm tra nạp tiền", "Đã thanh toán nhưng đơn hàng chưa cập nhật", "Bị trừ tiền nhưng giao dịch chưa được ghi nhận"],
            RETURN: ["Kiểm tra tình trạng yêu cầu đổi trả", "Yêu cầu đổi trả bị từ chối hoặc xử lý sai", "Vấn đề trong quá trình đổi trả"],
            WALLET: ["Kiểm tra biến động số dư ví", "Số dư ví không chính xác", "Giao dịch ví không rõ nguồn gốc"],
            COMMISSION: ["Hoa hồng chưa được ghi nhận", "Hoa hồng chưa được thanh toán", "Số tiền hoa hồng không chính xác"],
            WITHDRAWAL: ["Kiểm tra tình trạng rút tiền", "Đã rút tiền nhưng chưa nhận được tiền", "Lệnh rút tiền bị từ chối"],
            ACCOUNT: ["Không thể đăng nhập", "Tài khoản bị khóa hoặc hạn chế", "Cập nhật thông tin tài khoản"],
            REF: [],
            FEEDBACK: ["Góp ý trải nghiệm mua sắm", "Góp ý chất lượng sản phẩm", "Góp ý dịch vụ chăm sóc khách hàng"],
            OTHER: ["Cần tư vấn thêm", "Lỗi khi sử dụng hệ thống", "Vấn đề chưa được phân loại"],
        };
        if (!subject || subject.length > MAX_SUBJECT_LENGTH || !subjectCatalog[input.category]?.includes(subject)) {
            throw new Error("COMPLAINT_INVALID_SUBJECT");
        }

        if (!content || content.length > MAX_CONTENT_LENGTH) {
            throw new Error("COMPLAINT_INVALID_CONTENT");
        }

        const allowedCategories = [
            "ORDER",
            "PAYMENT",
            "RETURN",
            "WALLET",
            "COMMISSION",
            "WITHDRAWAL",
            "ACCOUNT",
            "FEEDBACK",
            "REF",
            "OTHER",
        ];

        if (!allowedCategories.includes(input.category)) {
            throw new Error("COMPLAINT_INVALID_CATEGORY");
        }
        if (input.category === "RETURN") {
            throw new Error("COMPLAINT_RETURN_USES_DEDICATED_WORKFLOW");
        }

        const accountId = BigInt(input.accountId);
        const referenceRequired = input.category === "RETURN" || input.category === "WITHDRAWAL" || (input.category === "COMMISSION" && subject !== "Hoa hồng chưa được ghi nhận") || (input.category === "ORDER" && (subject === "Theo dõi tiến trình đơn hàng" || subject === "Vấn đề khi nhận hàng" || subject === "Sai sót thông tin đơn hàng")) || (input.category === "PAYMENT" && (subject === "Kiểm tra nạp tiền" || subject === "Đã thanh toán nhưng đơn hàng chưa cập nhật"));
        if (referenceRequired && !details.reference) throw new Error(input.category === "RETURN" ? "COMPLAINT_RETURN_REFERENCE_REQUIRED" : "COMPLAINT_REFERENCE_REQUIRED");
        if (details.reference) {
            await this.validateMemberReference(accountId, input.platform, input.category, details.reference, subject);
            const ownedReferences = await this.listMemberReferences(accountId, input.platform, input.category, subject);
            const selectedReference = ownedReferences.find((item: { value: string }) => item.value === details.reference);
            if (!selectedReference) throw new Error("COMPLAINT_REFERENCE_NOT_OWNED");
            details.referenceLabel = selectedReference.label;
            if ("transferContent" in selectedReference && selectedReference.transferContent) details.referenceCode = selectedReference.transferContent;
            if ("status" in selectedReference && selectedReference.status) details.referenceStatus = selectedReference.status;
            if ("statusCode" in selectedReference && selectedReference.statusCode) details.referenceStatusCode = String(selectedReference.statusCode);
            if (selectedReference.amount) details.amount = selectedReference.amount;
            if ("occurredAt" in selectedReference && selectedReference.occurredAt) details.occurredAt = selectedReference.occurredAt;
            if (input.category === "ORDER") {
                const order = await prisma.order.findFirst({
                    where: { id: BigInt(details.reference), accountId, platform: input.platform },
                    select: {
                        orderNumber: true, status: true, paymentStatus: true, paymentMethod: true,
                        createdAt: true, processingAt: true, shippingAt: true, shippedAt: true,
                        deliveredAt: true, estimatedDeliveryAt: true,
                        commissionReviewUntil: true,
                        items: { select: { productName: true, quantity: true } },
                    },
                });
                if (order) {
                    details.orderNumber = order.orderNumber;
                    details.orderStatusCode = order.status;
                    details.orderPaymentStatus = order.paymentStatus;
                    details.orderPaymentMethod = order.paymentMethod;
                    details.orderCreatedAt = order.createdAt.toISOString();
                    details.orderProcessingAt = order.processingAt?.toISOString() ?? "";
                    details.orderShippingAt = order.shippingAt?.toISOString() ?? "";
                    details.orderShippedAt = order.shippedAt?.toISOString() ?? "";
                    details.orderDeliveredAt = order.deliveredAt?.toISOString() ?? "";
                    details.orderEstimatedDeliveryAt = order.estimatedDeliveryAt?.toISOString() ?? "";
                    details.commissionReviewUntil = order.commissionReviewUntil?.toISOString() ?? "";
                    details.orderItemsSummary = order.items.map((item) => `${item.productName} × ${item.quantity}`).join(" · ");
                }
            }
        }
        const now = new Date();
        const responseDueAt = new Date(
            now.getTime() + RESPONSE_SLA_HOURS * 60 * 60 * 1000,
        );

        const createdComplaint = await prisma.$transaction(async (tx) => {
            const account = await tx.userAccount.findUnique({
                where: { id: accountId },
                select: {
                    id: true,
                    platform: true,
                    status: true,
                },
            });

            if (
                !account ||
                account.platform !== input.platform ||
                account.status !== "ACTIVE"
            ) {
                throw new Error("COMPLAINT_ACCOUNT_NOT_ALLOWED");
            }

            let complaint;

            // Retry if the generated ticket code collides with an existing code.
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    complaint = await tx.complaint.create({
                        data: {
                            ticketCode: this.generateTicketCode(),
                            accountId,
                            category: input.category as
                                | "ORDER"
                                | "PAYMENT"
                                | "RETURN"
                                | "WALLET"
                                | "COMMISSION"
                                | "WITHDRAWAL"
                                | "ACCOUNT"
                                | "FEEDBACK"
                                | "REF"
                                | "OTHER",
                            subject,
                            details: Object.keys(details).length ? details : undefined,
                            status: ComplaintStatus.PENDING,
                            firstResponseAt: null,
                            lastMemberMessageAt: now,
                            lastAdminReplyAt: null,
                            responseDueAt,
                            responsePending: true,
                            messages: {
                                create: {
                                    senderType: ComplaintActorType.ACCOUNT,
                                    senderAccountId: accountId,
                                    messageType: ComplaintMessageType.MESSAGE,
                                    content,
                                },
                            },
                        },
                    });

                    break;
                } catch (error) {
                    const isUniqueConflict =
                        typeof error === "object" &&
                        error !== null &&
                        "code" in error &&
                        error.code === "P2002";

                    if (!isUniqueConflict || attempt === 2) {
                        throw error;
                    }
                }
            }

            if (!complaint) {
                throw new Error("COMPLAINT_CREATE_FAILED");
            }

            await tx.complaintHistory.create({
                data: {
                    complaintId: complaint.id,
                    actorType: ComplaintActorType.ACCOUNT,
                    actorAccountId: accountId,
                    action: "CREATED",
                    oldValue: null,
                    newValue: JSON.stringify({
                        ticketCode: complaint.ticketCode,
                        status: ComplaintStatus.PENDING,
                        category: input.category,
                    }),
                },
            });

            // Route every new ticket to the active Admin with the lightest
            // open-ticket workload so assignment-only access never strands
            // a newly created complaint in an invisible unassigned queue.
            const activeAdmins = await tx.adminAccount.findMany({
                where: { role: AdminRole.ADMIN, status: AdminStatus.ACTIVE },
                select: { id: true },
                orderBy: { id: "asc" },
            });
            if (activeAdmins.length > 0) {
                const workloads = await tx.complaintAssignment.groupBy({
                    by: ["adminId"],
                    where: {
                        adminId: { in: activeAdmins.map((admin) => admin.id) },
                        complaint: {
                            status: { in: [ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS] },
                        },
                    },
                    _count: { _all: true },
                });
                const workloadByAdmin = new Map(
                    workloads.map((item) => [item.adminId.toString(), item._count._all]),
                );
                const assignee = [...activeAdmins].sort((a, b) =>
                    (workloadByAdmin.get(a.id.toString()) ?? 0) -
                    (workloadByAdmin.get(b.id.toString()) ?? 0) ||
                    (a.id < b.id ? -1 : 1),
                )[0];

                if (!assignee) throw new Error("COMPLAINT_ASSIGNEE_NOT_ACTIVE");
                await tx.complaintAssignment.create({
                    data: { complaintId: complaint.id, adminId: assignee.id },
                });
                await tx.complaintHistory.create({
                    data: {
                        complaintId: complaint.id,
                        actorType: ComplaintActorType.ADMIN,
                        actorAdminId: assignee.id,
                        action: "AUTO_ASSIGNED",
                        oldValue: null,
                        newValue: JSON.stringify({ adminId: assignee.id.toString() }),
                    },
                });
            }

            return complaint;
        });

        await publishAccountNotification({
            recipientType: input.platform,
            recipientId: accountId,
            type: "COMPLAINT_CREATED",
            title: "Đã tiếp nhận yêu cầu hỗ trợ",
            message: `Yêu cầu ${createdComplaint.ticketCode} đã được tạo và chuyển đến bộ phận hỗ trợ.`,
            targetUrl: input.platform === AccountPlatform.FRANCHISE ? "/franchise" : "/member",
            metadata: { complaintId: createdComplaint.id.toString(), ticketCode: createdComplaint.ticketCode },
        });
        const assignment = await prisma.complaintAssignment.findFirst({
            where: { complaintId: createdComplaint.id },
            select: { adminId: true },
        });
        if (assignment) {
            await publishNotification({
                recipientType: "ADMIN",
                recipientId: assignment.adminId,
                type: "COMPLAINT_NEW",
                title: "Khiếu nại mới được phân công",
                message: `Yêu cầu ${createdComplaint.ticketCode}: ${createdComplaint.subject}`,
                targetUrl: "/admin/member-support",
                metadata: { complaintId: createdComplaint.id.toString() },
            });
        }
        return createdComplaint;
    }

    async listOwn(
        accountId: string | number | bigint,
        platform: AccountPlatform,
    ) {
        this.validateCustomerPlatform(platform);

        const id = BigInt(accountId);

        const account = await prisma.userAccount.findUnique({
            where: { id },
            select: { id: true, platform: true, status: true },
        });

        if (
            !account ||
            account.platform !== platform ||
            account.status !== "ACTIVE"
        ) {
            throw new Error("COMPLAINT_ACCOUNT_NOT_ALLOWED");
        }

        const complaints = await prisma.complaint.findMany({
            where: { accountId: id, category: { not: ComplaintCategory.REF } },
            orderBy: { createdAt: "desc" },
            take: 50,
            select: {
                id: true,
                ticketCode: true,
                category: true,
                subject: true,
                status: true,
                responsePending: true,
                responseDueAt: true,
                createdAt: true,
                updatedAt: true,
                closedAt: true,
                _count: {
                    select: {
                        messages: {
                            where: {
                                messageType: ComplaintMessageType.MESSAGE,
                                deletedAt: null,
                            },
                        },
                    },
                },
            },
        });
        return complaints;
    }

    async getOwn(
        accountId: string | number | bigint,
        platform: AccountPlatform,
        complaintId: string | number | bigint,
    ) {
        this.validateCustomerPlatform(platform);

        const id = BigInt(accountId);
        const ticketId = BigInt(complaintId);

        const account = await prisma.userAccount.findUnique({
            where: { id },
            select: { id: true, platform: true, status: true },
        });

        if (
            !account ||
            account.platform !== platform ||
            account.status !== "ACTIVE"
        ) {
            throw new Error("COMPLAINT_ACCOUNT_NOT_ALLOWED");
        }

        const complaint = await prisma.complaint.findFirst({
            where: {
                id: ticketId,
                accountId: id,
                category: { not: ComplaintCategory.REF },
            },
            select: {
                id: true,
                ticketCode: true,
                category: true,
                subject: true,
                status: true,
                resolutionReason: true,
                details: true,
                responseDueAt: true,
                responsePending: true,
                firstResponseAt: true,
                createdAt: true,
                updatedAt: true,
                closedAt: true,
                messages: {
                    where: {
                        messageType: ComplaintMessageType.MESSAGE,
                        deletedAt: null,
                    },
                    orderBy: { createdAt: "asc" },
                    select: {
                        id: true,
                        senderType: true,
                        senderAccountId: true,
                        senderAdminId: true,
                        messageType: true,
                        content: true,
                        createdAt: true,
                        attachments: {
                            select: {
                                id: true,
                                originalName: true,
                                mimeType: true,
                                sizeBytes: true,
                                createdAt: true,
                            },
                        },
                    },
                },
                histories: {
                    where: {
                        OR: [
                            { actorType: ComplaintActorType.ACCOUNT, actorAccountId: id },
                            { action: { in: ["ORDER_RESOLUTION_RECORDED", "BUSINESS_RESOLUTION_RECORDED"] }, actorType: ComplaintActorType.ADMIN },
                        ],
                    },
                    orderBy: { createdAt: "asc" },
                    select: {
                        action: true,
                        oldValue: true,
                        newValue: true,
                        createdAt: true,
                    },
                },
            },
        });

        if (!complaint) {
            throw new Error("COMPLAINT_NOT_FOUND");
        }

        return complaint;
    }

    async listAdmin(input: {
        adminId: string | number | bigint;
        status?: string;
        category?: string;
        search?: string;
        page?: number;
        pageSize?: number;
    }) {
        const allowedStatuses = Object.values(ComplaintStatus);
        const allowedCategories = Object.values(ComplaintCategory);

        if (
            input.status &&
            !allowedStatuses.includes(input.status as ComplaintStatus)
        ) {
            throw new Error("COMPLAINT_INVALID_STATUS");
        }

        if (
            input.category &&
            !allowedCategories.includes(input.category as ComplaintCategory)
        ) {
            throw new Error("COMPLAINT_INVALID_CATEGORY");
        }

        const page = input.page ?? 1;
        const pageSize = input.pageSize ?? 20;

        if (
            !Number.isInteger(page) ||
            page < 1 ||
            !Number.isInteger(pageSize) ||
            pageSize < 1 ||
            pageSize > 100
        ) {
            throw new Error("COMPLAINT_INVALID_PAGINATION");
        }

        const search = input.search?.trim();

        const where = {
            AND: [{
                OR: [
                    { assignments: { some: { adminId: BigInt(input.adminId) } } },
                    { assignments: { none: {} } },
                    { histories: { some: { actorAdminId: BigInt(input.adminId), action: "ADMIN_LEFT" } } },
                ],
            }],
            ...(input.status
                ? { status: input.status as ComplaintStatus }
                : {}),
            ...(input.category
                ? { category: input.category as ComplaintCategory }
                : {}),
            ...(search
                ? {
                    OR: [
                        { ticketCode: { contains: search } },
                        { subject: { contains: search } },
                    ],
                }
                : {}),
        };

        const [items, total] = await prisma.$transaction([
            prisma.complaint.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * pageSize,
                take: pageSize,
                select: {
                    id: true,
                    ticketCode: true,
                    accountId: true,
                    category: true,
                    subject: true,
                    status: true,
                    responsePending: true,
                    responseDueAt: true,
                    createdAt: true,
                    updatedAt: true,
                    closedAt: true,
                    _count: {
                        select: {
                            messages: {
                                where: { deletedAt: null },
                            },
                        },
                    },
                },
            }),
            prisma.complaint.count({ where }),
        ]);

        return {
            items,
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize),
        };
    }

    async getAdmin(complaintId: string | number | bigint, adminId: string | number | bigint) {
        const id = BigInt(complaintId);

        const complaint = await prisma.complaint.findFirst({
            where: {
                id,
                OR: [
                    { assignments: { some: { adminId: BigInt(adminId) } } },
                    { assignments: { none: {} } },
                    { histories: { some: { actorAdminId: BigInt(adminId), action: "ADMIN_LEFT" } } },
                ],
            },
            select: {
                id: true,
                ticketCode: true,
                accountId: true,
                account: {
                    select: {
                        platform: true,
                        status: true,
                        email: true,
                        phone: true,
                        person: { select: { fullName: true } },
                    },
                },
                category: true,
                subject: true,
                status: true,
                resolutionReason: true,
                details: true,
                firstResponseAt: true,
                lastMemberMessageAt: true,
                lastAdminReplyAt: true,
                responseDueAt: true,
                responsePending: true,
                createdAt: true,
                updatedAt: true,
                closedAt: true,

                messages: {
                    where: { deletedAt: null },
                    orderBy: { createdAt: "asc" },
                    select: {
                        id: true,
                        senderType: true,
                        senderAccountId: true,
                        senderAdminId: true,
                        messageType: true,
                        content: true,
                        createdAt: true,
                        attachments: {
                            select: {
                                id: true,
                                originalName: true,
                                mimeType: true,
                                sizeBytes: true,
                                createdAt: true,
                            },
                        },
                    },
                },

                assignments: {
                    orderBy: { assignedAt: "asc" },
                    select: {
                        adminId: true,
                        assignedAt: true,
                    },
                },

                histories: {
                    orderBy: { createdAt: "asc" },
                    select: {
                        actorType: true,
                        actorAccountId: true,
                        actorAdminId: true,
                        action: true,
                        oldValue: true,
                        newValue: true,
                        createdAt: true,
                    },
                },
            },
        });

        if (!complaint) {
            throw new Error("COMPLAINT_NOT_FOUND");
        }

        const details = complaint.details && typeof complaint.details === "object" && !Array.isArray(complaint.details)
            ? complaint.details as Record<string, unknown>
            : {};
        const reference = typeof details.reference === "string" && /^[1-9]\d*$/.test(details.reference)
            ? BigInt(details.reference)
            : null;

        if (complaint.category === "ORDER" && reference) {
            const order = await prisma.order.findFirst({
                where: { id: reference, accountId: complaint.accountId },
                select: {
                    status: true,
                    paymentStatus: true,
                    paymentMethod: true,
                    processingAt: true,
                    shippingAt: true,
                    shippedAt: true,
                    deliveredAt: true,
                    estimatedDeliveryAt: true,
                    commissionReviewUntil: true,
                },
            });
            if (order) {
                return {
                    ...complaint,
                    details: {
                        ...details,
                        orderStatusCode: order.status,
                        referenceStatus: order.status,
                        orderPaymentStatus: order.paymentStatus,
                        orderPaymentMethod: order.paymentMethod,
                        orderProcessingAt: order.processingAt?.toISOString() ?? "",
                        orderShippingAt: order.shippingAt?.toISOString() ?? "",
                        orderShippedAt: order.shippedAt?.toISOString() ?? "",
                        orderDeliveredAt: order.deliveredAt?.toISOString() ?? "",
                        orderEstimatedDeliveryAt: order.estimatedDeliveryAt?.toISOString() ?? "",
                        commissionReviewUntil: order.commissionReviewUntil?.toISOString() ?? "",
                    },
                };
            }
        }

        if (complaint.category === "PAYMENT" && reference) {
            const instruction = await prisma.paymentInstruction.findFirst({
                where: { id: reference, accountId: complaint.accountId },
                select: { status: true },
            });
            if (instruction) {
                return {
                    ...complaint,
                    details: { ...details, referenceStatus: instruction.status },
                };
            }
        }

        if (complaint.category === "COMMISSION" && !reference) {
            const createdCommission = await prisma.complaintHistory.findFirst({
                where: { complaintId: id, action: "COMMISSION_CREATED_FROM_COMPLAINT" },
                orderBy: { createdAt: "desc" },
                select: { newValue: true },
            });
            if (createdCommission?.newValue) {
                try {
                    const createdData = JSON.parse(createdCommission.newValue) as { commissionId?: string };
                    if (createdData.commissionId) {
                        return {
                            ...complaint,
                            details: {
                                ...details,
                                reference: createdData.commissionId,
                                referenceLabel: "Hoa hồng vừa được ghi nhận",
                            },
                        };
                    }
                } catch {
                    // Keep the original complaint details if legacy history is malformed.
                }
            }
        }

        return complaint;
    }

    async assignAdmin(
        complaintId: string | number | bigint,
        adminId: string | number | bigint,
        actorAdminId: string | number | bigint,
    ) {
        let ticketId: bigint;
        let targetAdminId: bigint;
        let actorId: bigint;

        try {
            ticketId = BigInt(complaintId);
            targetAdminId = BigInt(adminId);
            actorId = BigInt(actorAdminId);
        } catch {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (
            ticketId <= 0n ||
            targetAdminId <= 0n ||
            actorId <= 0n
        ) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        return prisma.$transaction(async (tx) => {
            // Lock the complaint row so concurrent assignments
            // cannot exceed the maximum of two assigned admins.
            const lockedRows = await tx.$queryRaw<
                Array<{ id: bigint }>
            >`
                SELECT id
                FROM complaints
                WHERE id = ${ticketId}
                FOR UPDATE
            `;

            if (lockedRows.length === 0) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            const complaint = await tx.complaint.findUnique({
                where: { id: ticketId },
                select: {
                    id: true,
                    status: true,
                    assignments: {
                        select: {
                            adminId: true,
                        },
                        orderBy: {
                            assignedAt: "asc",
                        },
                    },
                },
            });

            if (!complaint) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            if (
                complaint.status === ComplaintStatus.RESOLVED ||
                complaint.status === ComplaintStatus.REJECTED
            ) {
                throw new Error("COMPLAINT_ALREADY_CLOSED");
            }

            const actorCurrentlyAssigned = complaint.assignments.some((assignment) => assignment.adminId === actorId);
            const actorPreviouslyLeft = !actorCurrentlyAssigned && !!(await tx.complaintHistory.findFirst({
                where: { complaintId: ticketId, actorAdminId: actorId, action: "ADMIN_LEFT" },
                select: { id: true },
            }));
            // Assignment is self-claim only. Handing a ticket to another Admin
            // must go through transferAdmin so the previous owner is replaced atomically.
            if (targetAdminId !== actorId || actorCurrentlyAssigned) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }
            if (complaint.assignments.length > 0 && !actorPreviouslyLeft) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }

            const targetAdmin = await tx.adminAccount.findUnique({
                where: {
                    id: targetAdminId,
                },
                select: {
                    id: true,
                    username: true,
                    email: true,
                    role: true,
                    status: true,
                },
            });

            if (
                !targetAdmin ||
                targetAdmin.role !== AdminRole.ADMIN ||
                targetAdmin.status !== AdminStatus.ACTIVE
            ) {
                throw new Error("COMPLAINT_ASSIGNEE_NOT_ACTIVE");
            }

            if (
                complaint.assignments.some(
                    (assignment) =>
                        assignment.adminId === targetAdminId,
                )
            ) {
                throw new Error("COMPLAINT_ADMIN_ALREADY_ASSIGNED");
            }

            if (complaint.assignments.length >= 2 && !actorPreviouslyLeft) {
                throw new Error("COMPLAINT_MAX_ASSIGNEES_REACHED");
            }

            const actor = await tx.adminAccount.findUnique({
                where: {
                    id: actorId,
                },
                select: {
                    id: true,
                    role: true,
                    status: true,
                },
            });

            if (
                !actor ||
                actor.role !== AdminRole.ADMIN ||
                actor.status !== AdminStatus.ACTIVE
            ) {
                throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
            }

            const assignment = await tx.complaintAssignment.create({
                data: {
                    complaintId: ticketId,
                    adminId: targetAdminId,
                },
                select: {
                    id: true,
                    complaintId: true,
                    adminId: true,
                    assignedAt: true,
                    admin: {
                        select: {
                            username: true,
                            email: true,
                        },
                    },
                },
            });

            await tx.complaintHistory.create({
                data: {
                    complaintId: ticketId,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: actorId,
                    action: actorPreviouslyLeft ? "ADMIN_REJOINED" : "ASSIGNED",
                    oldValue: JSON.stringify({
                        adminIds: complaint.assignments.map(
                            (item) => item.adminId.toString(),
                        ),
                    }),
                    newValue: JSON.stringify({
                        adminId: targetAdminId.toString(),
                        username: targetAdmin.username,
                    }),
                },
            });

            return assignment;
        });
    }

    async transferAdmin(
        complaintId: string | number | bigint,
        targetAdminId: string | number | bigint,
        actorAdminId: string | number | bigint,
    ) {
        const ticketId = BigInt(complaintId);
        const targetId = BigInt(targetAdminId);
        const actorId = BigInt(actorAdminId);
        if (ticketId <= 0n || targetId <= 0n || actorId <= 0n || targetId === actorId) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        return prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM complaints WHERE id = ${ticketId} FOR UPDATE`;
            const complaint = await tx.complaint.findUnique({
                where: { id: ticketId },
                select: {
                    id: true, status: true,
                    assignments: { select: { adminId: true } },
                },
            });
            if (!complaint) throw new Error("COMPLAINT_NOT_FOUND");
            if (complaint.status === ComplaintStatus.RESOLVED || complaint.status === ComplaintStatus.REJECTED) {
                throw new Error("COMPLAINT_ALREADY_CLOSED");
            }
            if (!complaint.assignments.some((item) => item.adminId === actorId)) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }

            const [actor, target] = await Promise.all([
                tx.adminAccount.findUnique({ where: { id: actorId }, select: { id: true, role: true, status: true } }),
                tx.adminAccount.findUnique({ where: { id: targetId }, select: { id: true, username: true, email: true, role: true, status: true } }),
            ]);
            if (!actor || actor.role !== AdminRole.ADMIN || actor.status !== AdminStatus.ACTIVE) {
                throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
            }
            if (!target || target.role !== AdminRole.ADMIN || target.status !== AdminStatus.ACTIVE) {
                throw new Error("COMPLAINT_ASSIGNEE_NOT_ACTIVE");
            }

            const previousAssignees = complaint.assignments.map((item) => item.adminId.toString());
            await tx.complaintAssignment.deleteMany({ where: { complaintId: ticketId } });
            const assignment = await tx.complaintAssignment.create({
                data: { complaintId: ticketId, adminId: targetId },
                select: { adminId: true, assignedAt: true },
            });
            await tx.complaintHistory.create({
                data: {
                    complaintId: ticketId,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: actorId,
                    action: "ADMIN_TRANSFERRED",
                    oldValue: JSON.stringify({ adminIds: previousAssignees }),
                    newValue: JSON.stringify({ adminId: targetId.toString(), username: target.username }),
                },
            });
            return { ...assignment, targetAdmin: { username: target.username, email: target.email } };
        });
    }

    async unassignAdmin(
        complaintId: string | number | bigint,
        targetAdminId: string | number | bigint,
        actorAdminId: string | number | bigint,
    ) {
        const ticketId = BigInt(complaintId);
        const targetId = BigInt(targetAdminId);
        const actorId = BigInt(actorAdminId);

        if (ticketId <= 0n || targetId <= 0n || actorId <= 0n) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        return prisma.$transaction(async (tx) => {
            await tx.$queryRaw`
                SELECT id FROM complaints WHERE id = ${ticketId} FOR UPDATE
            `;
            const complaint = await tx.complaint.findUnique({
                where: { id: ticketId },
                select: {
                    id: true,
                    status: true,
                    assignments: { select: { adminId: true } },
                },
            });
            if (!complaint) throw new Error("COMPLAINT_NOT_FOUND");
            if (
                complaint.status === ComplaintStatus.RESOLVED ||
                complaint.status === ComplaintStatus.REJECTED
            ) {
                throw new Error("COMPLAINT_ALREADY_CLOSED");
            }
            if (targetId !== actorId) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }
            if (!complaint.assignments.some((item) => item.adminId === actorId)) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }
            if (complaint.assignments.length <= 1 && targetId !== actorId) {
                throw new Error("COMPLAINT_LAST_ASSIGNEE_REQUIRED");
            }

            await tx.complaintAssignment.deleteMany({
                where: { complaintId: ticketId, adminId: targetId },
            });
            await tx.complaintHistory.create({
                data: {
                    complaintId: ticketId,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: actorId,
                    action: targetId === actorId ? "ADMIN_LEFT" : "UNASSIGNED",
                    oldValue: JSON.stringify({ adminId: targetId.toString() }),
                    newValue: JSON.stringify({
                        adminIds: complaint.assignments
                            .filter((item) => item.adminId !== targetId)
                            .map((item) => item.adminId.toString()),
                    }),
                },
            });
            return { success: true };
        });
    }

    async sendCustomerMessage(
        complaintId: string | number | bigint,
        accountId: string | number | bigint,
        platform: AccountPlatform,
        content: string,
    ) {
        this.validateCustomerPlatform(platform);

        let ticketId: bigint;
        let actorId: bigint;

        try {
            ticketId = BigInt(complaintId);
            actorId = BigInt(accountId);
        } catch {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (ticketId <= 0n || actorId <= 0n) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        const normalizedContent = content?.trim();

        if (
            !normalizedContent ||
            normalizedContent.length > MAX_CONTENT_LENGTH
        ) {
            throw new Error("COMPLAINT_INVALID_CONTENT");
        }

        return prisma.$transaction(async (tx) => {
            const lockedRows = await tx.$queryRaw<
                Array<{ id: bigint }>
            >`
                SELECT id
                FROM complaints
                WHERE id = ${ticketId}
                FOR UPDATE
            `;

            if (lockedRows.length === 0) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            const account = await tx.userAccount.findUnique({
                where: { id: actorId },
                select: {
                    id: true,
                    platform: true,
                    status: true,
                },
            });

            if (
                !account ||
                account.platform !== platform ||
                account.status !== "ACTIVE"
            ) {
                throw new Error("COMPLAINT_ACCOUNT_NOT_ALLOWED");
            }

            const complaint = await tx.complaint.findFirst({
                where: {
                    id: ticketId,
                    accountId: actorId,
                },
                select: {
                    id: true,
                    status: true,
                    responseDueAt: true,
                    responsePending: true,
                    lastMemberMessageAt: true,
                },
            });

            if (!complaint) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            if (
                complaint.status === ComplaintStatus.RESOLVED ||
                complaint.status === ComplaintStatus.REJECTED
            ) {
                throw new Error("COMPLAINT_ALREADY_CLOSED");
            }

            const now = new Date();

            const responseDueAt = new Date(
                now.getTime() +
                RESPONSE_SLA_HOURS * 60 * 60 * 1000,
            );

            const message = await tx.complaintMessage.create({
                data: {
                    complaintId: ticketId,
                    senderType: ComplaintActorType.ACCOUNT,
                    senderAccountId: actorId,
                    messageType: ComplaintMessageType.MESSAGE,
                    content: normalizedContent,
                },
                select: {
                    id: true,
                    complaintId: true,
                    senderType: true,
                    senderAccountId: true,
                    messageType: true,
                    content: true,
                    createdAt: true,
                },
            });

            await tx.complaint.update({
                where: { id: ticketId },
                data: {
                    lastMemberMessageAt: now,
                    responseDueAt,
                    responsePending: true,
                },
            });

            await tx.complaintHistory.create({
                data: {
                    complaintId: ticketId,
                    actorType: ComplaintActorType.ACCOUNT,
                    actorAccountId: actorId,
                    action: "CUSTOMER_MESSAGE",
                    oldValue: JSON.stringify({
                        lastMemberMessageAt:
                            complaint.lastMemberMessageAt?.toISOString() ??
                            null,
                        responseDueAt:
                            complaint.responseDueAt?.toISOString() ??
                            null,
                        responsePending: complaint.responsePending,
                    }),
                    newValue: JSON.stringify({
                        messageId: message.id.toString(),
                        lastMemberMessageAt: now.toISOString(),
                        responseDueAt: responseDueAt.toISOString(),
                        responsePending: true,
                    }),
                },
            });

            return message;
        });
    }

    async sendAdminMessage(
        complaintId: string | number | bigint,
        actorAdminId: string | number | bigint,
        content: string,
        messageType: ComplaintMessageType = ComplaintMessageType.MESSAGE,
    ) {
        let ticketId: bigint;
        let actorId: bigint;

        try {
            ticketId = BigInt(complaintId);
            actorId = BigInt(actorAdminId);
        } catch {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (ticketId <= 0n || actorId <= 0n) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (
            messageType !== ComplaintMessageType.MESSAGE &&
            messageType !== ComplaintMessageType.INTERNAL_NOTE
        ) {
            throw new Error("COMPLAINT_INVALID_MESSAGE_TYPE");
        }

        const normalizedContent = content?.trim();

        if (
            !normalizedContent ||
            normalizedContent.length > MAX_CONTENT_LENGTH
        ) {
            throw new Error("COMPLAINT_INVALID_CONTENT");
        }

        return prisma.$transaction(async (tx) => {
            const lockedRows = await tx.$queryRaw<
                Array<{ id: bigint }>
            >`
                SELECT id
                FROM complaints
                WHERE id = ${ticketId}
                FOR UPDATE
            `;

            if (lockedRows.length === 0) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            const complaint = await tx.complaint.findUnique({
                where: { id: ticketId },
                select: {
                    id: true,
                    status: true,
                    firstResponseAt: true,
                    assignments: {
                        where: { adminId: actorId },
                        select: { adminId: true },
                    },
                },
            });

            if (!complaint) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            if (
                complaint.status === ComplaintStatus.RESOLVED ||
                complaint.status === ComplaintStatus.REJECTED
            ) {
                throw new Error("COMPLAINT_ALREADY_CLOSED");
            }

            if (complaint.assignments.length === 0) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }
            const actor = await tx.adminAccount.findUnique({
                where: { id: actorId },
                select: {
                    id: true,
                    role: true,
                    status: true,
                },
            });

            if (
                !actor ||
                actor.role !== AdminRole.ADMIN ||
                actor.status !== AdminStatus.ACTIVE
            ) {
                throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
            }

            const now = new Date();

            const message = await tx.complaintMessage.create({
                data: {
                    complaintId: ticketId,
                    senderType: ComplaintActorType.ADMIN,
                    senderAdminId: actorId,
                    messageType,
                    content: normalizedContent,
                },
                select: {
                    id: true,
                    complaintId: true,
                    senderType: true,
                    senderAdminId: true,
                    messageType: true,
                    content: true,
                    createdAt: true,
                },
            });

            if (messageType === ComplaintMessageType.MESSAGE) {
                const updatedComplaint = await tx.complaint.update({
                    where: { id: ticketId },
                    data: {
                        firstResponseAt:
                            complaint.firstResponseAt ?? now,
                        lastAdminReplyAt: now,
                        responsePending: false,
                        ...(complaint.status === ComplaintStatus.PENDING
                            ? { status: ComplaintStatus.IN_PROGRESS }
                            : {}),
                    },
                    select: {
                        status: true,
                    },
                });

                if (complaint.status === ComplaintStatus.PENDING) {
                    await tx.complaintHistory.create({
                        data: {
                            complaintId: ticketId,
                            actorType: ComplaintActorType.ADMIN,
                            actorAdminId: actorId,
                            action: "STATUS_CHANGED",
                            oldValue: JSON.stringify({
                                status: ComplaintStatus.PENDING,
                            }),
                            newValue: JSON.stringify({
                                status: updatedComplaint.status,
                            }),
                        },
                    });
                }
            }

            await tx.complaintHistory.create({
                data: {
                    complaintId: ticketId,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: actorId,
                    action:
                        messageType === ComplaintMessageType.MESSAGE
                            ? "ADMIN_REPLIED"
                            : "INTERNAL_NOTE_ADDED",
                    oldValue: null,
                    newValue: JSON.stringify({
                        messageId: message.id.toString(),
                        messageType,
                    }),
                },
            });

            if (messageType === ComplaintMessageType.INTERNAL_NOTE) {
                await tx.complaint.update({
                    where: { id: ticketId },
                    data: { updatedAt: now },
                });
            }

            return message;
        });
    }

    async recallAdminMessage(
        complaintId: string | number | bigint,
        messageId: string | number | bigint,
        actorAdminId: string | number | bigint,
    ) {
        let ticketId: bigint;
        let targetMessageId: bigint;
        let actorId: bigint;

        try {
            ticketId = BigInt(complaintId);
            targetMessageId = BigInt(messageId);
            actorId = BigInt(actorAdminId);
        } catch {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (
            ticketId <= 0n ||
            targetMessageId <= 0n ||
            actorId <= 0n
        ) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        return prisma.$transaction(async (tx) => {
            const lockedRows = await tx.$queryRaw<
                Array<{ id: bigint }>
            >`
                SELECT id
                FROM complaints
                WHERE id = ${ticketId}
                FOR UPDATE
            `;

            if (lockedRows.length === 0) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            const complaint = await tx.complaint.findUnique({
                where: { id: ticketId },
                select: {
                    id: true,
                    status: true,
                    assignments: {
                        where: { adminId: actorId },
                        select: { adminId: true },
                    },
                },
            });

            if (!complaint) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }

            if (
                complaint.status === ComplaintStatus.RESOLVED ||
                complaint.status === ComplaintStatus.REJECTED
            ) {
                throw new Error("COMPLAINT_ALREADY_CLOSED");
            }

            if (complaint.assignments.length === 0) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }

            const actor = await tx.adminAccount.findUnique({
                where: { id: actorId },
                select: {
                    id: true,
                    role: true,
                    status: true,
                },
            });

            if (
                !actor ||
                actor.role !== AdminRole.ADMIN ||
                actor.status !== AdminStatus.ACTIVE
            ) {
                throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
            }

            const message = await tx.complaintMessage.findFirst({
                where: {
                    id: targetMessageId,
                    complaintId: ticketId,
                },
                select: {
                    id: true,
                    complaintId: true,
                    senderType: true,
                    senderAdminId: true,
                    messageType: true,
                    content: true,
                    createdAt: true,
                    deletedAt: true,
                },
            });

            if (!message || message.deletedAt !== null) {
                throw new Error("COMPLAINT_MESSAGE_NOT_FOUND");
            }

            if (
                message.messageType !== ComplaintMessageType.MESSAGE ||
                message.senderType !== ComplaintActorType.ADMIN
            ) {
                throw new Error("COMPLAINT_MESSAGE_NOT_RECALLABLE");
            }

            if (message.senderAdminId !== actorId) {
                throw new Error("COMPLAINT_MESSAGE_NOT_OWNED");
            }

            const now = new Date();
            const recallWindowMs = 5 * 60 * 1000;

            if (
                now.getTime() - message.createdAt.getTime() >
                recallWindowMs
            ) {
                throw new Error(
                    "COMPLAINT_MESSAGE_RECALL_WINDOW_EXPIRED",
                );
            }

            const updated = await tx.complaintMessage.updateMany({
                where: {
                    id: targetMessageId,
                    complaintId: ticketId,
                    senderType: ComplaintActorType.ADMIN,
                    senderAdminId: actorId,
                    messageType: ComplaintMessageType.MESSAGE,
                    deletedAt: null,
                },
                data: {
                    deletedAt: now,
                    deletedByAdminId: actorId,
                },
            });

            if (updated.count !== 1) {
                throw new Error("COMPLAINT_MESSAGE_NOT_FOUND");
            }

            await tx.complaintHistory.create({
                data: {
                    complaintId: ticketId,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: actorId,
                    action: "ADMIN_MESSAGE_RECALLED",
                    oldValue: null,
                    newValue: JSON.stringify({
                        messageId: targetMessageId.toString(),
                        recalledAt: now.toISOString(),
                    }),
                },
            });

            return {
                id: targetMessageId,
                complaintId: ticketId,
                deletedAt: now,
                deletedByAdminId: actorId,
            };
        });
    }

    async sendCustomerMessageWithAttachment(
        complaintId: string | number | bigint,
        accountId: string | number | bigint,
        platform: AccountPlatform,
        content: string,
        attachment: StoredComplaintAttachment,
    ) {
        this.validateCustomerPlatform(platform);

        let ticketId: bigint;
        let actorId: bigint;

        try {
            ticketId = BigInt(complaintId);
            actorId = BigInt(accountId);
        } catch {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (ticketId <= 0n || actorId <= 0n) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        // Attachment-only replies are supported by the member/admin UI.
        // Keep a non-empty message body for the database record.
        const normalizedContent =
            content?.trim() || "Đã gửi tệp đính kèm.";

        try {
            if (normalizedContent.length > MAX_CONTENT_LENGTH) {
                throw new Error("COMPLAINT_INVALID_CONTENT");
            }

            return await prisma.$transaction(async (tx) => {
                const lockedRows = await tx.$queryRaw<
                    Array<{ id: bigint }>
                >`
                    SELECT id
                    FROM complaints
                    WHERE id = ${ticketId}
                    FOR UPDATE
                `;

                if (lockedRows.length === 0) {
                    throw new Error("COMPLAINT_NOT_FOUND");
                }

                const account = await tx.userAccount.findUnique({
                    where: { id: actorId },
                    select: {
                        id: true,
                        platform: true,
                        status: true,
                    },
                });

                if (
                    !account ||
                    account.platform !== platform ||
                    account.status !== "ACTIVE"
                ) {
                    throw new Error("COMPLAINT_ACCOUNT_NOT_ALLOWED");
                }

                const complaint = await tx.complaint.findFirst({
                    where: {
                        id: ticketId,
                        accountId: actorId,
                    },
                    select: {
                        id: true,
                        status: true,
                        responseDueAt: true,
                        responsePending: true,
                        lastMemberMessageAt: true,
                    },
                });

                if (!complaint) {
                    throw new Error("COMPLAINT_NOT_FOUND");
                }

                if (
                    complaint.status === ComplaintStatus.RESOLVED ||
                    complaint.status === ComplaintStatus.REJECTED
                ) {
                    throw new Error("COMPLAINT_ALREADY_CLOSED");
                }

                const now = new Date();
                const responseDueAt = new Date(
                    now.getTime() +
                    RESPONSE_SLA_HOURS * 60 * 60 * 1000,
                );

                const message = await tx.complaintMessage.create({
                    data: {
                        complaintId: ticketId,
                        senderType: ComplaintActorType.ACCOUNT,
                        senderAccountId: actorId,
                        messageType: ComplaintMessageType.MESSAGE,
                        content: normalizedContent,
                        attachments: {
                            create: {
                                originalName: attachment.originalName,
                                storageKey: attachment.storageKey,
                                mimeType: attachment.mimeType,
                                sizeBytes: attachment.sizeBytes,
                            },
                        },
                    },
                    include: {
                        attachments: {
                            select: {
                                id: true,
                                originalName: true,
                                mimeType: true,
                                sizeBytes: true,
                                createdAt: true,
                            },
                        },
                    },
                });

                await tx.complaint.update({
                    where: { id: ticketId },
                    data: {
                        lastMemberMessageAt: now,
                        responseDueAt,
                        responsePending: true,
                    },
                });

                await tx.complaintHistory.create({
                    data: {
                        complaintId: ticketId,
                        actorType: ComplaintActorType.ACCOUNT,
                        actorAccountId: actorId,
                        action: "CUSTOMER_MESSAGE",
                        oldValue: JSON.stringify({
                            lastMemberMessageAt:
                                complaint.lastMemberMessageAt?.toISOString() ??
                                null,
                            responseDueAt:
                                complaint.responseDueAt?.toISOString() ??
                                null,
                            responsePending: complaint.responsePending,
                        }),
                        newValue: JSON.stringify({
                            messageId: message.id.toString(),
                            messageType: ComplaintMessageType.MESSAGE,
                            hasAttachment: true,
                            lastMemberMessageAt: now.toISOString(),
                            responseDueAt: responseDueAt.toISOString(),
                            responsePending: true,
                        }),
                    },
                });

                return message;
            });
        } catch (error) {
            try {
                await complaintAttachmentService.remove(
                    attachment.storageKey,
                );
            } catch (cleanupError) {
                throw new AggregateError(
                    [error, cleanupError],
                    "COMPLAINT_ATTACHMENT_TRANSACTION_AND_CLEANUP_FAILED",
                );
            }

            throw error;
        }
    }

    async sendAdminMessageWithAttachment(
        complaintId: string | number | bigint,
        actorAdminId: string | number | bigint,
        content: string,
        attachment: StoredComplaintAttachment,
    ) {
        let ticketId: bigint;
        let actorId: bigint;

        try {
            ticketId = BigInt(complaintId);
            actorId = BigInt(actorAdminId);
        } catch {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (ticketId <= 0n || actorId <= 0n) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        const normalizedContent = content?.trim() || "Đã gửi tệp đính kèm.";

        if (normalizedContent.length > MAX_CONTENT_LENGTH) {
            throw new Error("COMPLAINT_INVALID_CONTENT");
        }

        try {
            return await prisma.$transaction(async (tx) => {
                const lockedRows = await tx.$queryRaw<
                    Array<{ id: bigint }>
                >`
                    SELECT id
                    FROM complaints
                    WHERE id = ${ticketId}
                    FOR UPDATE
                `;

                if (lockedRows.length === 0) {
                    throw new Error("COMPLAINT_NOT_FOUND");
                }

                const complaint = await tx.complaint.findUnique({
                    where: { id: ticketId },
                    select: {
                        id: true,
                        status: true,
                        firstResponseAt: true,
                        assignments: {
                            where: { adminId: actorId },
                            select: { adminId: true },
                        },
                    },
                });

                if (!complaint) {
                    throw new Error("COMPLAINT_NOT_FOUND");
                }

                if (
                    complaint.status === ComplaintStatus.RESOLVED ||
                    complaint.status === ComplaintStatus.REJECTED
                ) {
                    throw new Error("COMPLAINT_ALREADY_CLOSED");
                }

                if (complaint.assignments.length === 0) {
                    throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
                }

                const actor = await tx.adminAccount.findUnique({
                    where: { id: actorId },
                    select: {
                        id: true,
                        role: true,
                        status: true,
                    },
                });

                if (
                    !actor ||
                    actor.role !== AdminRole.ADMIN ||
                    actor.status !== AdminStatus.ACTIVE
                ) {
                    throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
                }

                const now = new Date();

                const message = await tx.complaintMessage.create({
                    data: {
                        complaintId: ticketId,
                        senderType: ComplaintActorType.ADMIN,
                        senderAdminId: actorId,
                        messageType: ComplaintMessageType.MESSAGE,
                        content: normalizedContent,
                        attachments: {
                            create: {
                                originalName: attachment.originalName,
                                storageKey: attachment.storageKey,
                                mimeType: attachment.mimeType,
                                sizeBytes: attachment.sizeBytes,
                            },
                        },
                    },
                    include: {
                        attachments: {
                            select: {
                                id: true,
                                originalName: true,
                                mimeType: true,
                                sizeBytes: true,
                                createdAt: true,
                            },
                        },
                    },
                });

                const updatedComplaint = await tx.complaint.update({
                    where: { id: ticketId },
                    data: {
                        firstResponseAt:
                            complaint.firstResponseAt ?? now,
                        lastAdminReplyAt: now,
                        responsePending: false,
                        ...(complaint.status === ComplaintStatus.PENDING
                            ? { status: ComplaintStatus.IN_PROGRESS }
                            : {}),
                    },
                    select: {
                        status: true,
                    },
                });

                if (complaint.status === ComplaintStatus.PENDING) {
                    await tx.complaintHistory.create({
                        data: {
                            complaintId: ticketId,
                            actorType: ComplaintActorType.ADMIN,
                            actorAdminId: actorId,
                            action: "STATUS_CHANGED",
                            oldValue: JSON.stringify({
                                status: ComplaintStatus.PENDING,
                            }),
                            newValue: JSON.stringify({
                                status: updatedComplaint.status,
                            }),
                        },
                    });
                }

                await tx.complaintHistory.create({
                    data: {
                        complaintId: ticketId,
                        actorType: ComplaintActorType.ADMIN,
                        actorAdminId: actorId,
                        action: "ADMIN_REPLIED",
                        oldValue: null,
                        newValue: JSON.stringify({
                            messageId: message.id.toString(),
                            messageType: ComplaintMessageType.MESSAGE,
                            hasAttachment: true,
                        }),
                    },
                });

                return message;
            });
        } catch (error) {
            try {
                await complaintAttachmentService.remove(
                    attachment.storageKey,
                );
            } catch (cleanupError) {
                throw new AggregateError(
                    [error, cleanupError],
                    "COMPLAINT_ATTACHMENT_TRANSACTION_AND_CLEANUP_FAILED",
                );
            }

            throw error;
        }
    }

    async getCustomerAttachment(
        attachmentId: string,
        accountId: string,
        platform: AccountPlatform,
    ) {
        this.validateCustomerPlatform(platform);

        if (
            !/^[1-9]\d*$/.test(attachmentId) ||
            !/^[1-9]\d*$/.test(accountId)
        ) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        const attachment =
            await prisma.complaintAttachment.findFirst({
                where: {
                    id: BigInt(attachmentId),
                    message: {
                        messageType: ComplaintMessageType.MESSAGE,
                        deletedAt: null,
                        complaint: {
                            accountId: BigInt(accountId),
                        },
                    },
                },
                select: {
                    id: true,
                    originalName: true,
                    storageKey: true,
                    mimeType: true,
                    sizeBytes: true,
                    message: {
                        select: {
                            complaint: {
                                select: {
                                    account: {
                                        select: {
                                            platform: true,
                                            status: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });

        if (
            !attachment ||
            attachment.message.complaint.account.platform !== platform ||
            attachment.message.complaint.account.status !== "ACTIVE"
        ) {
            throw new Error("COMPLAINT_ATTACHMENT_NOT_FOUND");
        }

        const buffer = await complaintAttachmentService.read(
            attachment.storageKey,
        );

        return {
            originalName: attachment.originalName,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes,
            buffer,
        };
    }

    async getAdminAttachment(
        attachmentId: string,
        adminId: string,
    ) {
        if (
            !/^[1-9]\d*$/.test(attachmentId) ||
            !/^[1-9]\d*$/.test(adminId)
        ) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        const attachment =
            await prisma.complaintAttachment.findFirst({
                where: {
                    id: BigInt(attachmentId),
                    message: {
                        messageType: ComplaintMessageType.MESSAGE,
                        deletedAt: null,
                        complaint: {
                            assignments: {
                                some: {
                                    adminId: BigInt(adminId),
                                },
                            },
                        },
                    },
                },
                select: {
                    id: true,
                    originalName: true,
                    storageKey: true,
                    mimeType: true,
                    sizeBytes: true,
                },
            });

        if (!attachment) {
            throw new Error("COMPLAINT_ATTACHMENT_NOT_FOUND");
        }

        const actor = await prisma.adminAccount.findUnique({
            where: {
                id: BigInt(adminId),
            },
            select: {
                role: true,
                status: true,
            },
        });

        if (
            !actor ||
            actor.role !== AdminRole.ADMIN ||
            actor.status !== AdminStatus.ACTIVE
        ) {
            throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
        }

        const buffer = await complaintAttachmentService.read(
            attachment.storageKey,
        );

        return {
            originalName: attachment.originalName,
            mimeType: attachment.mimeType,
            sizeBytes: attachment.sizeBytes,
            buffer,
        };
    }

    private async getAssignedOpenComplaint(
        complaintId: string,
        actorAdminId: string,
        category: "ORDER" | "PAYMENT" | "ACCOUNT" | "COMMISSION" | "WITHDRAWAL",
    ) {
        if (!/^[1-9]\d*$/.test(complaintId) || !/^[1-9]\d*$/.test(actorAdminId)) {
            throw new Error("COMPLAINT_INVALID_ID");
        }
        const complaint = await prisma.complaint.findUnique({
            where: { id: BigInt(complaintId) },
            select: {
                id: true,
                accountId: true,
                category: true,
                subject: true,
                status: true,
                details: true,
                assignments: { where: { adminId: BigInt(actorAdminId) }, select: { adminId: true } },
            },
        });
        if (!complaint) throw new Error("COMPLAINT_NOT_FOUND");
        if (complaint.category !== category) throw new Error("COMPLAINT_CATEGORY_MISMATCH");
        if (complaint.status === ComplaintStatus.RESOLVED || complaint.status === ComplaintStatus.REJECTED) {
            throw new Error("COMPLAINT_ALREADY_CLOSED");
        }
        if (complaint.assignments.length === 0) throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
        const admin = await prisma.adminAccount.findUnique({
            where: { id: BigInt(actorAdminId) },
            select: { id: true, role: true, status: true },
        });
        if (!admin || admin.role !== AdminRole.ADMIN || admin.status !== AdminStatus.ACTIVE) {
            throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
        }
        const details = complaint.details && typeof complaint.details === "object" && !Array.isArray(complaint.details)
            ? complaint.details as Record<string, unknown>
            : {};
        return { complaint, details };
    }

    async executeOrderStatusAction(
        complaintId: string,
        actorAdminId: string,
        nextStatus: string,
    ) {
        const { complaint, details } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "ORDER");
        const orderReference = typeof details.reference === "string" ? details.reference : "";
        if (!/^[1-9]\d*$/.test(orderReference)) throw new Error("COMPLAINT_ORDER_REFERENCE_REQUIRED");
        const allowed = Object.values(OrderStatus) as string[];
        if (!allowed.includes(nextStatus)) throw new Error("COMPLAINT_ORDER_ACTION_INVALID");
        const order = await prisma.order.findFirst({
            where: { id: BigInt(orderReference), accountId: complaint.accountId },
            select: { id: true, status: true, paymentStatus: true, orderNumber: true },
        });
        if (!order) throw new Error("COMPLAINT_ORDER_NOT_FOUND");
        if (order.status === OrderStatus.SHIPPING && nextStatus === OrderStatus.CANCELLED) {
            throw new Error("COMPLAINT_ORDER_CANCELLATION_REQUIRES_CARRIER_RETURN");
        }
        if (nextStatus === OrderStatus.CANCELLED && order.paymentStatus === "PAID") {
            throw new Error("COMPLAINT_ORDER_REFUND_REQUIRED_BEFORE_CANCEL");
        }
        const updated = await orderService.updateOrderStatus(order.id, nextStatus as OrderStatus);
        await prisma.complaintHistory.create({
            data: {
                complaintId: complaint.id,
                actorType: ComplaintActorType.ADMIN,
                actorAdminId: BigInt(actorAdminId),
                action: "ORDER_OPERATION_EXECUTED",
                oldValue: JSON.stringify({ status: order.status }),
                newValue: JSON.stringify({
                    orderId: order.id.toString(),
                    orderNumber: order.orderNumber,
                    status: updated.status,
                    executedAt: new Date().toISOString(),
                }),
            },
        });
        return { orderId: order.id.toString(), orderNumber: order.orderNumber, status: updated.status };
    }

    async getMissingCommissionOrders(
        complaintId: string,
        actorAdminId: string,
    ) {
        const { complaint } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "COMMISSION");
        if (complaint.subject !== "Hoa hồng chưa được ghi nhận") {
            throw new Error("COMPLAINT_COMMISSION_CREATION_NOT_ALLOWED");
        }
        const eligibleNow = await demoClockService.getNow();
        const referrals = await prisma.referralRelationship.findMany({
            where: { sourceAccountId: complaint.accountId },
            select: { targetAccountId: true },
        });
        const targetAccountIds = referrals.map((item) => item.targetAccountId);
        if (!targetAccountIds.length) return [];
        const orders = await prisma.order.findMany({
            where: {
                accountId: { in: targetAccountIds },
                status: "DELIVERED",
                paymentStatus: "PAID",
                commissionEligibleAt: { lte: eligibleNow },
                commissionTransactions: { none: {} },
            },
            select: {
                id: true,
                orderNumber: true,
                platform: true,
                totalAmount: true,
                deliveredAt: true,
                commissionEligibleAt: true,
                account: {
                    select: { person: { select: { fullName: true } } },
                },
            },
            orderBy: { deliveredAt: "desc" },
            take: 100,
        });
        return orders.map((order) => ({
            id: order.id.toString(),
            orderNumber: order.orderNumber,
            platform: order.platform,
            totalAmount: order.totalAmount.toString(),
            deliveredAt: order.deliveredAt?.toISOString() ?? null,
            commissionEligibleAt: order.commissionEligibleAt?.toISOString() ?? null,
            buyerName: order.account.person.fullName,
        }));
    }

    async createMissingCommissionFromComplaint(
        complaintId: string,
        actorAdminId: string,
        orderId: string,
    ) {
        const { complaint } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "COMMISSION");
        if (complaint.subject !== "Hoa hồng chưa được ghi nhận") {
            throw new Error("COMPLAINT_COMMISSION_CREATION_NOT_ALLOWED");
        }
        if (!/^[1-9]\d*$/.test(orderId)) throw new Error("COMPLAINT_COMMISSION_ORDER_REQUIRED");
        const eligibleNow = await demoClockService.getNow();
        const candidateOrder = await prisma.order.findUnique({
            where: { id: BigInt(orderId) },
            select: { accountId: true },
        });
        if (!candidateOrder) throw new Error("COMPLAINT_COMMISSION_ORDER_NOT_OWNED");
        const referral = await prisma.referralRelationship.findUnique({
            where: { targetAccountId: candidateOrder.accountId },
            select: { sourceAccountId: true },
        });
        if (!referral || referral.sourceAccountId !== complaint.accountId) {
            throw new Error("COMPLAINT_COMMISSION_ORDER_NOT_OWNED");
        }
        const order = await prisma.order.findFirst({
            where: {
                id: BigInt(orderId),
                accountId: candidateOrder.accountId,
                status: "DELIVERED",
                paymentStatus: "PAID",
                commissionEligibleAt: { lte: eligibleNow },
                commissionTransactions: { none: {} },
            },
            select: { id: true, platform: true, orderNumber: true, totalAmount: true },
        });
        if (!order) throw new Error("COMPLAINT_COMMISSION_ORDER_NOT_ELIGIBLE");
        const sourceType = order.platform === "MEMBER"
            ? CommissionSourceType.MEMBER_ORDER
            : CommissionSourceType.FRANCHISE_ORDER;
        return prisma.$transaction(async (tx) => {
            const commission = await commissionService.createCommissionInTransaction(
                tx,
                { orderId: order.id, sourceType },
            );
            if (!commission) throw new Error("COMMISSION_CREATION_FAILED");
            const existingComplaint = await tx.complaint.findUnique({
                where: { id: complaint.id },
                select: { details: true },
            });
            const existingDetails = existingComplaint?.details && typeof existingComplaint.details === "object" && !Array.isArray(existingComplaint.details)
                ? existingComplaint.details as Record<string, string>
                : {};
            await tx.complaint.update({
                where: { id: complaint.id },
                data: {
                    details: {
                        ...existingDetails,
                        reference: commission.id.toString(),
                        referenceLabel: "Hoa hồng vừa được ghi nhận",
                    },
                },
            });
            await tx.complaintHistory.create({
                data: {
                    complaintId: complaint.id,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: BigInt(actorAdminId),
                    action: "COMMISSION_CREATED_FROM_COMPLAINT",
                    oldValue: null,
                    newValue: JSON.stringify({
                        commissionId: commission.id.toString(),
                        orderId: order.id.toString(),
                        orderNumber: order.orderNumber,
                        amount: commission.amount.toString(),
                        status: commission.status,
                        createdAt: new Date().toISOString(),
                    }),
                },
            });
            return commission;
        });
    }

    async executeWithdrawalActionFromComplaint(
        complaintId: string,
        actorAdminId: string,
        withdrawalId: string,
        action: "APPROVE" | "REJECT" | "COMPLETE",
        note?: string,
    ) {
        const { complaint } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "WITHDRAWAL");
        if (!/^[1-9]\d*$/.test(withdrawalId)) throw new Error("COMPLAINT_WITHDRAWAL_NOT_FOUND");
        if (action === "REJECT" && !note?.trim()) throw new Error("WITHDRAWAL_REJECTION_REASON_REQUIRED");
        const withdrawal = await prisma.withdrawalRequest.findFirst({
            where: { id: BigInt(withdrawalId), wallet: { accountId: complaint.accountId } },
            select: { id: true, status: true },
        });
        if (!withdrawal) throw new Error("COMPLAINT_WITHDRAWAL_NOT_FOUND");
        const result = action === "APPROVE"
            ? await withdrawalService.approveWithdrawal(withdrawal.id)
            : action === "REJECT"
                ? await withdrawalService.rejectWithdrawal(withdrawal.id, note?.trim())
                : await withdrawalService.completeWithdrawal(withdrawal.id);
        await prisma.complaintHistory.create({
            data: {
                complaintId: complaint.id,
                actorType: ComplaintActorType.ADMIN,
                actorAdminId: BigInt(actorAdminId),
                action: action === "APPROVE" ? "WITHDRAWAL_APPROVED_FROM_COMPLAINT" : action === "REJECT" ? "WITHDRAWAL_REJECTED_FROM_COMPLAINT" : "WITHDRAWAL_COMPLETED_FROM_COMPLAINT",
                oldValue: JSON.stringify({ status: withdrawal.status }),
                newValue: JSON.stringify({
                    withdrawalId,
                    status: result.status,
                    note: action === "REJECT" ? note?.trim() : undefined,
                    processedAt: new Date().toISOString(),
                }),
            },
        });
        return result;
    }

    async approveCommissionFromComplaint(
        complaintId: string,
        actorAdminId: string,
        commissionId: string,
    ) {
        const { complaint } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "COMMISSION");
        if (!/^[1-9]\d*$/.test(commissionId)) throw new Error("COMPLAINT_COMMISSION_NOT_FOUND");
        const commission = await prisma.commissionTransaction.findFirst({
            where: { id: BigInt(commissionId), accountId: complaint.accountId },
            select: { id: true, status: true },
        });
        if (!commission) throw new Error("COMPLAINT_COMMISSION_NOT_FOUND");
        const result = await commissionService.approveCommission(commission.id);
        await prisma.complaintHistory.create({
            data: {
                complaintId: complaint.id,
                actorType: ComplaintActorType.ADMIN,
                actorAdminId: BigInt(actorAdminId),
                action: "COMMISSION_APPROVED_FROM_COMPLAINT",
                oldValue: JSON.stringify({ status: commission.status }),
                newValue: JSON.stringify({ commissionId, status: result.status, approvedAt: new Date().toISOString() }),
            },
        });
        return result;
    }

    async payCommissionFromComplaint(
        complaintId: string,
        actorAdminId: string,
        commissionId: string,
    ) {
        const { complaint } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "COMMISSION");
        if (!/^[1-9]\d*$/.test(commissionId)) throw new Error("COMPLAINT_COMMISSION_NOT_FOUND");
        const commission = await prisma.commissionTransaction.findFirst({
            where: { id: BigInt(commissionId), accountId: complaint.accountId },
            select: { id: true, status: true },
        });
        if (!commission) throw new Error("COMPLAINT_COMMISSION_NOT_FOUND");
        const result = await commissionService.payCommission(commission.id);
        await prisma.complaintHistory.create({
            data: {
                complaintId: complaint.id,
                actorType: ComplaintActorType.ADMIN,
                actorAdminId: BigInt(actorAdminId),
                action: "COMMISSION_PAID_FROM_COMPLAINT",
                oldValue: JSON.stringify({ status: commission.status }),
                newValue: JSON.stringify({ commissionId, status: result.status, paidAt: new Date().toISOString() }),
            },
        });
        return result;
    }

    async updateAccountProfileFromComplaint(
        complaintId: string,
        actorAdminId: string,
        input: { fullName?: string; email?: string; phone?: string },
    ) {
        const { complaint } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "ACCOUNT");
        const fullName = input.fullName?.trim();
        const email = input.email?.trim();
        const phone = input.phone?.trim();
        if (!fullName && !email && !phone) throw new Error("COMPLAINT_ACCOUNT_PROFILE_FIELDS_REQUIRED");
        if (input.fullName !== undefined && (!fullName || fullName.length > 150)) throw new Error("COMPLAINT_ACCOUNT_PROFILE_INVALID");
        if (input.email !== undefined && (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new Error("COMPLAINT_ACCOUNT_PROFILE_INVALID");
        if (input.phone !== undefined && (!phone || phone.length > 20 || !/^\+?[0-9\s().-]+$/.test(phone))) throw new Error("COMPLAINT_ACCOUNT_PROFILE_INVALID");

        try {
            return await prisma.$transaction(async (tx) => {
                const account = await tx.userAccount.findUnique({
                    where: { id: complaint.accountId },
                    select: { id: true, personId: true, email: true, phone: true },
                });
                if (!account) throw new Error("ACCOUNT_NOT_FOUND");
                if (fullName) {
                    await tx.person.update({ where: { id: account.personId }, data: { fullName } });
                }
                const accountData: { email?: string; phone?: string } = {};
                if (email) accountData.email = email;
                if (phone) accountData.phone = phone;
                if (Object.keys(accountData).length) {
                    await tx.userAccount.update({ where: { id: account.id }, data: accountData });
                }
                await tx.complaintHistory.create({
                    data: {
                        complaintId: complaint.id,
                        actorType: ComplaintActorType.ADMIN,
                        actorAdminId: BigInt(actorAdminId),
                        action: "ACCOUNT_PROFILE_UPDATED_FROM_COMPLAINT",
                        oldValue: JSON.stringify({
                            email: account.email,
                            phone: account.phone,
                        }),
                        newValue: JSON.stringify({
                            fullNameChanged: Boolean(fullName),
                            emailChanged: Boolean(email),
                            phoneChanged: Boolean(phone),
                            updatedAt: new Date().toISOString(),
                        }),
                    },
                });
                const updated = await tx.userAccount.findUniqueOrThrow({
                    where: { id: account.id },
                    select: {
                        id: true,
                        email: true,
                        phone: true,
                        person: { select: { fullName: true } },
                    },
                });
                return {
                    accountId: updated.id.toString(),
                    fullName: updated.person.fullName,
                    email: updated.email,
                    phone: updated.phone,
                };
            });
        } catch (error) {
            if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
                throw new Error("COMPLAINT_ACCOUNT_CONTACT_DUPLICATE");
            }
            throw error;
        }
    }

    async executeAccountStatusAction(
        complaintId: string,
        actorAdminId: string,
        action: "LOCK" | "UNLOCK",
    ) {
        const { complaint } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "ACCOUNT");
        if (action !== "LOCK" && action !== "UNLOCK") throw new Error("COMPLAINT_ACCOUNT_ACTION_INVALID");
        const expectedStatus = action === "LOCK" ? "ACTIVE" : "LOCKED";
        const nextStatus = action === "LOCK" ? "LOCKED" : "ACTIVE";
        return prisma.$transaction(async (tx) => {
            const account = await tx.userAccount.findUnique({
                where: { id: complaint.accountId },
                select: {
                    id: true,
                    platform: true,
                    status: true,
                    franchiseProfile: { select: { status: true } },
                },
            });
            if (!account) throw new Error("ACCOUNT_NOT_FOUND");
            if (account.status !== expectedStatus) {
                throw new Error(action === "LOCK" ? "ACCOUNT_NOT_ACTIVE" : "ACCOUNT_NOT_LOCKED");
            }
            if (
                action === "UNLOCK" &&
                account.platform === "FRANCHISE" &&
                account.franchiseProfile &&
                account.franchiseProfile.status !== "ACTIVE" &&
                account.franchiseProfile.status !== "LOCKED"
            ) {
                throw new Error("ACCOUNT_FRANCHISE_RESTRICTION_ACTIVE");
            }
            const updated = await tx.userAccount.updateMany({
                where: {
                    id: complaint.accountId,
                    platform: { in: ["MEMBER", "FRANCHISE"] },
                    status: expectedStatus,
                },
                data: { status: nextStatus },
            });
            if (updated.count !== 1) throw new Error("ACCOUNT_STATUS_CHANGED_CONCURRENTLY");
            if (
                action === "UNLOCK" &&
                account.platform === "FRANCHISE" &&
                account.franchiseProfile?.status === "LOCKED"
            ) {
                await tx.franchiseProfile.update({
                    where: { accountId: complaint.accountId },
                    data: { status: "ACTIVE" },
                });
            }
            await tx.complaintHistory.create({
                data: {
                    complaintId: complaint.id,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: BigInt(actorAdminId),
                    action: action === "LOCK" ? "ACCOUNT_LOCKED_FROM_COMPLAINT" : "ACCOUNT_UNLOCKED_FROM_COMPLAINT",
                    oldValue: JSON.stringify({
                        accountStatus: expectedStatus,
                        franchiseStatus: account.franchiseProfile?.status ?? null,
                    }),
                    newValue: JSON.stringify({
                        accountStatus: nextStatus,
                        franchiseStatus: action === "UNLOCK" && account.franchiseProfile?.status === "LOCKED" ? "ACTIVE" : account.franchiseProfile?.status ?? null,
                        changedAt: new Date().toISOString(),
                    }),
                },
            });
            return { accountId: complaint.accountId.toString(), status: nextStatus };
        });
    }

    async approvePaymentFromComplaint(
        complaintId: string,
        actorAdminId: string,
        bankTransactionId: string,
        note?: string,
    ) {
        const { complaint, details } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "PAYMENT");
        const reference = typeof details.reference === "string" ? details.reference : "";
        if (!/^[1-9]\d*$/.test(reference) || !/^[1-9]\d*$/.test(bankTransactionId)) {
            throw new Error("COMPLAINT_PAYMENT_REFERENCE_REQUIRED");
        }
        const instruction = await prisma.paymentInstruction.findFirst({
            where: { id: BigInt(reference), accountId: complaint.accountId },
            select: { id: true, type: true, status: true },
        });
        if (!instruction) throw new Error("COMPLAINT_PAYMENT_NOT_FOUND");
        const result = await paymentInstructionService.manualApprove(instruction.id, {
            adminId: BigInt(actorAdminId),
            bankTransactionId: BigInt(bankTransactionId),
            note,
        });
        await prisma.complaintHistory.create({
            data: {
                complaintId: complaint.id,
                actorType: ComplaintActorType.ADMIN,
                actorAdminId: BigInt(actorAdminId),
                action: "PAYMENT_CONFIRMED_FROM_COMPLAINT",
                oldValue: JSON.stringify({ status: instruction.status }),
                newValue: JSON.stringify({
                    paymentInstructionId: instruction.id.toString(),
                    type: instruction.type,
                    status: result.status,
                    bankTransactionId,
                    confirmedAt: new Date().toISOString(),
                }),
            },
        });
        return result;
    }

    async rejectTopUpFromComplaint(
        complaintId: string,
        actorAdminId: string,
        note: string,
    ) {
        const { complaint, details } = await this.getAssignedOpenComplaint(complaintId, actorAdminId, "PAYMENT");
        const reference = typeof details.reference === "string" ? details.reference : "";
        if (!/^[1-9]\d*$/.test(reference)) throw new Error("COMPLAINT_PAYMENT_REFERENCE_REQUIRED");
        const instruction = await prisma.paymentInstruction.findFirst({
            where: { id: BigInt(reference), accountId: complaint.accountId },
            select: { id: true, type: true, status: true },
        });
        if (!instruction) throw new Error("COMPLAINT_PAYMENT_NOT_FOUND");
        if (instruction.type !== "WALLET_TOP_UP") throw new Error("PAYMENT_INSTRUCTION_TYPE_UNSUPPORTED");
        const result = await paymentInstructionService.rejectWalletTopUp(instruction.id, {
            adminId: BigInt(actorAdminId),
            note,
        });
        await prisma.complaintHistory.create({
            data: {
                complaintId: complaint.id,
                actorType: ComplaintActorType.ADMIN,
                actorAdminId: BigInt(actorAdminId),
                action: "PAYMENT_REJECTED_FROM_COMPLAINT",
                oldValue: JSON.stringify({ status: instruction.status }),
                newValue: JSON.stringify({ paymentInstructionId: instruction.id.toString(), status: result.status, note, rejectedAt: new Date().toISOString() }),
            },
        });
        return result;
    }

    async updateStatus(
        complaintId: string,
        actorAdminId: string,
        status: "IN_PROGRESS" | "RESOLVED" | "REJECTED",
        resolutionReason?: string,
        resolutionDetails?: {
            outcomeCode: string;
            outcomeLabel: string;
            executionStatus: "PENDING" | "COMPLETED";
            resultSummary: string;
            memberMessage: string;
            internalNote?: string;
        },
    ) {
        if (!/^[1-9]\d*$/.test(complaintId)) {
            throw new Error("INVALID_COMPLAINT_ID");
        }

        if (!/^[1-9]\d*$/.test(actorAdminId)) {
            throw new Error("COMPLAINT_INVALID_ID");
        }

        if (
            status !== "IN_PROGRESS" &&
            status !== "RESOLVED" &&
            status !== "REJECTED"
        ) {
            throw new Error("COMPLAINT_INVALID_STATUS");
        }

        const normalizedReason =
            typeof resolutionReason === "string"
                ? resolutionReason.trim()
                : "";

        if (
            (status === "RESOLVED" || status === "REJECTED") &&
            !normalizedReason
        ) {
            throw new Error("COMPLAINT_RESOLUTION_REASON_REQUIRED");
        }

        const normalizedOrderResolution = resolutionDetails ? {
            outcomeCode: resolutionDetails.outcomeCode?.trim().slice(0, 80) ?? "",
            outcomeLabel: resolutionDetails.outcomeLabel?.trim().slice(0, 160) ?? "",
            executionStatus: resolutionDetails.executionStatus,
            resultSummary: resolutionDetails.resultSummary?.trim().slice(0, 2000) ?? "",
            memberMessage: resolutionDetails.memberMessage?.trim().slice(0, 2000) ?? "",
            internalNote: resolutionDetails.internalNote?.trim().slice(0, 2000) ?? "",
        } : null;
        if (normalizedOrderResolution && (
            !normalizedOrderResolution.outcomeCode ||
            !normalizedOrderResolution.outcomeLabel ||
            !normalizedOrderResolution.resultSummary ||
            !normalizedOrderResolution.memberMessage ||
            !["PENDING", "COMPLETED"].includes(normalizedOrderResolution.executionStatus)
        )) {
            throw new Error("COMPLAINT_ORDER_RESOLUTION_INVALID");
        }
        if (normalizedOrderResolution && (
            (normalizedOrderResolution.executionStatus === "COMPLETED" && status !== "RESOLVED") ||
            (normalizedOrderResolution.executionStatus === "PENDING" && status !== "IN_PROGRESS")
        )) {
            throw new Error("COMPLAINT_ORDER_RESOLUTION_STATUS_MISMATCH");
        }

        return prisma.$transaction(async (tx) => {
            const ticketId = BigInt(complaintId);
            const actorId = BigInt(actorAdminId);

            await tx.$queryRaw`
                SELECT id
                FROM complaints
                WHERE id = ${ticketId}
                FOR UPDATE
            `;

            const complaint = await tx.complaint.findUnique({
                where: { id: ticketId },
                select: {
                    id: true,
                    accountId: true,
                    status: true,
                    category: true,
                    details: true,
                    resolutionReason: true,
                    firstResponseAt: true,
                    lastAdminReplyAt: true,
                    closedAt: true,
                    assignments: {
                        where: { adminId: actorId },
                        select: { adminId: true },
                    },
                },
            });

            if (!complaint) {
                throw new Error("COMPLAINT_NOT_FOUND");
            }
            if (normalizedOrderResolution && complaint.category === "RETURN") {
                throw new Error("COMPLAINT_RETURN_USES_DEDICATED_WORKFLOW");
            }

            if (
                complaint.status === ComplaintStatus.RESOLVED ||
                complaint.status === ComplaintStatus.REJECTED
            ) {
                throw new Error("COMPLAINT_ALREADY_CLOSED");
            }

            if (complaint.assignments.length === 0) {
                throw new Error("COMPLAINT_ADMIN_NOT_ASSIGNED");
            }

            const actor = await tx.adminAccount.findUnique({
                where: { id: actorId },
                select: {
                    id: true,
                    role: true,
                    status: true,
                },
            });

            if (
                !actor ||
                actor.role !== AdminRole.ADMIN ||
                actor.status !== AdminStatus.ACTIVE
            ) {
                throw new Error("COMPLAINT_ACTOR_NOT_ACTIVE");
            }

            const now = new Date();
            const isClosing =
                status === "RESOLVED" || status === "REJECTED";

            if (normalizedOrderResolution?.executionStatus === "COMPLETED") {
                const detailsForResolution = complaint.details && typeof complaint.details === "object" && !Array.isArray(complaint.details)
                    ? complaint.details as Record<string, unknown>
                    : {};
                const referenceForResolution = typeof detailsForResolution.reference === "string" && /^[1-9]\d*$/.test(detailsForResolution.reference)
                    ? BigInt(detailsForResolution.reference)
                    : null;
                const outcomeCode = normalizedOrderResolution.outcomeCode;

                if (complaint.category === "WALLET" && ["ADJUSTMENT_MADE", "BALANCE_CORRECTED", "TRANSACTION_REVERSED"].includes(outcomeCode)) {
                    const created = await tx.complaintHistory.findFirst({
                        where: { complaintId: ticketId, action: "WALLET_ADJUSTMENT_CREATED" },
                        orderBy: { createdAt: "desc" },
                        select: { newValue: true },
                    });
                    const ticketCode = created?.newValue ? (JSON.parse(created.newValue) as { ticketCode?: string }).ticketCode : undefined;
                    const adjustment = ticketCode ? await tx.financialAdjustment.findUnique({
                        where: { ticketCode },
                        select: { status: true },
                    }) : null;
                    if (adjustment?.status !== "COMPLETED") throw new Error("COMPLAINT_WALLET_ADJUSTMENT_NOT_COMPLETED");
                }

                if (complaint.category === "COMMISSION" && ["COMMISSION_RECORDED", "COMMISSION_PAID"].includes(outcomeCode)) {
                    const commission = referenceForResolution ? await tx.commissionTransaction.findUnique({
                        where: { id: referenceForResolution },
                        select: { status: true },
                    }) : null;
                    if (!commission) throw new Error("COMPLAINT_COMMISSION_NOT_FOUND");
                    if (outcomeCode === "COMMISSION_RECORDED" && commission.status !== "APPROVED" && commission.status !== "PAID") {
                        throw new Error("COMPLAINT_COMMISSION_NOT_COMPLETED");
                    }
                    if (outcomeCode === "COMMISSION_PAID" && commission.status !== "PAID") {
                        throw new Error("COMPLAINT_COMMISSION_NOT_COMPLETED");
                    }
                }

                if (complaint.category === "WITHDRAWAL") {
                    const unsupportedWithdrawalOutcomes = ["BANK_TRACE", "TRANSFER_REISSUED", "WITHDRAWAL_REOPENED", "DETAILS_CORRECTION"];
                    if (unsupportedWithdrawalOutcomes.includes(outcomeCode)) {
                        throw new Error("COMPLAINT_WITHDRAWAL_EXTERNAL_OPERATION_REQUIRED");
                    }
                    if (["WITHDRAWAL_PROCESSING", "PAYOUT_PENDING"].includes(outcomeCode)) {
                        throw new Error("COMPLAINT_WITHDRAWAL_MUST_REMAIN_IN_PROGRESS");
                    }
                    if (["WITHDRAWAL_COMPLETED", "WITHDRAWAL_REJECTED", "TRANSFER_CONFIRMED", "REJECTION_EXPLAINED"].includes(outcomeCode)) {
                        const withdrawal = referenceForResolution ? await tx.withdrawalRequest.findUnique({
                            where: { id: referenceForResolution },
                            select: { status: true },
                        }) : null;
                        if (!withdrawal) throw new Error("COMPLAINT_WITHDRAWAL_NOT_FOUND");
                        if (["WITHDRAWAL_COMPLETED", "TRANSFER_CONFIRMED"].includes(outcomeCode) && withdrawal.status !== "COMPLETED") {
                            throw new Error("COMPLAINT_WITHDRAWAL_NOT_COMPLETED");
                        }
                        if (["WITHDRAWAL_REJECTED", "REJECTION_EXPLAINED"].includes(outcomeCode) && withdrawal.status !== "REJECTED") {
                            throw new Error("COMPLAINT_WITHDRAWAL_NOT_COMPLETED");
                        }
                    }
                }

                if (complaint.category === "COMMISSION" && ["COMMISSION_ADJUSTED", "PAYOUT_REVIEW", "ELIGIBILITY_REVIEW", "CALCULATION_REVIEW"].includes(outcomeCode)) {
                    throw new Error("COMPLAINT_COMMISSION_EXTERNAL_OPERATION_REQUIRED");
                }

                if (complaint.category === "ACCOUNT") {
                    if (outcomeCode === "ACCOUNT_UPDATED") {
                        const profileUpdate = await tx.complaintHistory.findFirst({
                            where: { complaintId: ticketId, action: "ACCOUNT_PROFILE_UPDATED_FROM_COMPLAINT" },
                            select: { id: true },
                        });
                        if (!profileUpdate) throw new Error("COMPLAINT_ACCOUNT_PROFILE_NOT_UPDATED");
                    }
                    if (outcomeCode === "ACCESS_RESTORED") {
                        const account = await tx.userAccount.findUnique({
                            where: { id: BigInt(complaint.accountId) },
                            select: {
                                status: true,
                                platform: true,
                                franchiseProfile: { select: { status: true } },
                            },
                        });
                        const unlockAction = await tx.complaintHistory.findFirst({
                            where: { complaintId: ticketId, action: "ACCOUNT_UNLOCKED_FROM_COMPLAINT" },
                            select: { id: true },
                        });
                        if (
                            !account ||
                            account.status !== "ACTIVE" ||
                            (account.platform === "FRANCHISE" && account.franchiseProfile?.status !== "ACTIVE") ||
                            !unlockAction
                        ) {
                            throw new Error("COMPLAINT_ACCOUNT_ACCESS_NOT_RESTORED");
                        }
                    }
                }

                if (complaint.category === "PAYMENT") {
                    const externalPaymentOutcomes = ["TOPUP_REFUNDED", "REFUND_INITIATED", "BANK_INVESTIGATION", "SYNC_PENDING"];
                    if (externalPaymentOutcomes.includes(outcomeCode)) {
                        throw new Error("COMPLAINT_PAYMENT_EXTERNAL_OPERATION_REQUIRED");
                    }
                    if (["TOPUP_CONFIRMED", "PAYMENT_CONFIRMED", "RECONCILED"].includes(outcomeCode)) {
                        const instruction = referenceForResolution ? await tx.paymentInstruction.findUnique({
                            where: { id: referenceForResolution },
                            select: { status: true },
                        }) : null;
                        if (!instruction || (instruction.status !== "MANUAL_APPROVED" && instruction.status !== "COMPLETED")) {
                            throw new Error("COMPLAINT_PAYMENT_NOT_CONFIRMED");
                        }
                    }
                    if (outcomeCode === "TOPUP_REJECTED") {
                        const instruction = referenceForResolution ? await tx.paymentInstruction.findUnique({
                            where: { id: referenceForResolution },
                            select: { status: true },
                        }) : null;
                        if (!instruction || instruction.status !== "CANCELLED") {
                            throw new Error("COMPLAINT_PAYMENT_NOT_REJECTED");
                        }
                    }
                }

                if (complaint.category === "ORDER") {
                    const externalOrderOutcomes = [
                        "REDELIVERY", "MISDELIVERED", "LOST", "MISSING_ITEMS_SENT",
                        "REPLACEMENT", "REFUND", "CARRIER_CLAIM", "CARRIER_CHANGE_REQUESTED",
                        "ORDER_CORRECTION", "CANCEL_REORDER", "UPDATED",
                    ];
                    if (externalOrderOutcomes.includes(outcomeCode)) {
                        throw new Error("COMPLAINT_ORDER_EXTERNAL_OPERATION_REQUIRED");
                    }
                    if (outcomeCode === "DELIVERED_CONFIRMED") {
                        const order = referenceForResolution ? await tx.order.findUnique({
                            where: { id: referenceForResolution },
                            select: { accountId: true, status: true },
                        }) : null;
                        if (!order || order.accountId !== BigInt(complaint.accountId) || order.status !== "DELIVERED") {
                            throw new Error("COMPLAINT_ORDER_DELIVERY_NOT_CONFIRMED");
                        }
                    }
                    if (outcomeCode === "DELIVERY_PENDING") {
                        throw new Error("COMPLAINT_ORDER_MUST_REMAIN_IN_PROGRESS");
                    }
                }
            }

            if (isClosing) {
                const details = complaint.details && typeof complaint.details === "object" && !Array.isArray(complaint.details)
                    ? complaint.details as Record<string, unknown>
                    : {};
                const reference = typeof details.reference === "string" && /^[1-9]\d*$/.test(details.reference)
                    ? BigInt(details.reference)
                    : null;

                if (complaint.category === "WALLET") {
                    const createdHistory = await tx.complaintHistory.findFirst({
                        where: { complaintId: ticketId, action: "WALLET_ADJUSTMENT_CREATED" },
                        orderBy: { createdAt: "desc" },
                        select: { newValue: true },
                    });
                    if (createdHistory?.newValue) {
                        try {
                            const adjustmentData = JSON.parse(createdHistory.newValue) as { ticketCode?: string };
                            if (adjustmentData.ticketCode) {
                                const adjustment = await tx.financialAdjustment.findUnique({
                                    where: { ticketCode: adjustmentData.ticketCode },
                                    select: { id: true, status: true, expiresAt: true, direction: true, amount: true },
                                });
                                if (!adjustment) {
                                    throw new Error("COMPLAINT_WALLET_ADJUSTMENT_STATE_INVALID");
                                }
                                if (adjustment.status === "PENDING" && adjustment.expiresAt <= now) {
                                    const expired = await tx.financialAdjustment.updateMany({
                                        where: { id: adjustment.id, status: "PENDING" },
                                        data: { status: "EXPIRED" },
                                    });
                                    if (expired.count === 1) {
                                        await tx.complaintHistory.create({
                                            data: {
                                                complaintId: ticketId,
                                                actorType: ComplaintActorType.ADMIN,
                                                actorAdminId: actorId,
                                                action: "WALLET_ADJUSTMENT_EXPIRED",
                                                oldValue: null,
                                                newValue: JSON.stringify({
                                                    ticketCode: adjustmentData.ticketCode,
                                                    direction: adjustment.direction,
                                                    amount: adjustment.amount.toString(),
                                                    status: "EXPIRED",
                                                    expiredAt: now.toISOString(),
                                                }),
                                            },
                                        });
                                    } else {
                                        const refreshed = await tx.financialAdjustment.findUnique({
                                            where: { id: adjustment.id },
                                            select: { status: true },
                                        });
                                        if (refreshed?.status === "PENDING") {
                                            throw new Error("COMPLAINT_WALLET_ADJUSTMENT_PENDING");
                                        }
                                    }
                                } else if (adjustment.status === "PENDING") {
                                    throw new Error("COMPLAINT_WALLET_ADJUSTMENT_PENDING");
                                }
                            }
                        } catch (error) {
                            if (error instanceof Error && error.message === "COMPLAINT_WALLET_ADJUSTMENT_PENDING") throw error;
                            throw new Error("COMPLAINT_WALLET_ADJUSTMENT_STATE_INVALID");
                        }
                    }
                }

                if (complaint.category === "COMMISSION" && reference) {
                    const commission = await tx.commissionTransaction.findUnique({
                        where: { id: reference },
                        select: { status: true },
                    });
                    if (!commission) throw new Error("COMPLAINT_COMMISSION_NOT_FOUND");
                    if (commission.status === "PENDING" || commission.status === "APPROVED") {
                        throw new Error("COMPLAINT_COMMISSION_PENDING");
                    }
                }

                if (complaint.category === "WITHDRAWAL" && reference) {
                    const withdrawal = await tx.withdrawalRequest.findUnique({
                        where: { id: reference },
                        select: { status: true },
                    });
                    if (!withdrawal) throw new Error("COMPLAINT_WITHDRAWAL_NOT_FOUND");
                    if (withdrawal.status === "PENDING" || withdrawal.status === "APPROVED") {
                        throw new Error("COMPLAINT_WITHDRAWAL_PENDING");
                    }
                }

                if (complaint.category === "PAYMENT" && reference) {
                    const instruction = await tx.paymentInstruction.findUnique({
                        where: { id: reference },
                        select: { status: true },
                    });
                    if (!instruction) throw new Error("COMPLAINT_PAYMENT_NOT_FOUND");
                    if (
                        instruction.status === "PARTIALLY_PAID" ||
                        (instruction.status === "WAITING" && !["NO_DEBIT_FOUND", "PAYMENT_NOT_FOUND"].includes(normalizedOrderResolution?.outcomeCode ?? ""))
                    ) {
                        throw new Error("COMPLAINT_PAYMENT_PENDING");
                    }
                }

                if (complaint.category === "ORDER" && normalizedOrderResolution?.executionStatus !== "COMPLETED") {
                    const latestResolution = await tx.complaintHistory.findFirst({
                        where: { complaintId: ticketId, action: "ORDER_RESOLUTION_RECORDED" },
                        orderBy: { createdAt: "desc" },
                        select: { newValue: true },
                    });
                    if (!latestResolution?.newValue) {
                        throw new Error("COMPLAINT_ORDER_RESOLUTION_REQUIRED");
                    }
                    try {
                        const resolution = JSON.parse(latestResolution.newValue) as { executionStatus?: string };
                        if (resolution.executionStatus !== "COMPLETED") {
                            throw new Error("COMPLAINT_ORDER_OPERATION_PENDING");
                        }
                    } catch (error) {
                        if (error instanceof Error && error.message.startsWith("COMPLAINT_ORDER_")) throw error;
                        throw new Error("COMPLAINT_ORDER_RESOLUTION_INVALID");
                    }
                }
            }

            const updated = await tx.complaint.update({
                where: { id: ticketId },
                data: {
                    status,
                    resolutionReason: isClosing
                        ? normalizedReason
                        : null,
                    closedAt: isClosing ? now : null,
                    responsePending: normalizedOrderResolution || isClosing
                        ? false
                        : undefined,
                    ...(normalizedOrderResolution ? {
                        firstResponseAt: complaint.firstResponseAt ?? now,
                        lastAdminReplyAt: now,
                    } : {}),
                },
                select: {
                    id: true,
                    ticketCode: true,
                    status: true,
                    resolutionReason: true,
                    closedAt: true,
                    responsePending: true,
                    updatedAt: true,
                },
            });

            await tx.complaintHistory.create({
                data: {
                    complaintId: ticketId,
                    actorType: ComplaintActorType.ADMIN,
                    actorAdminId: actorId,
                    action: "STATUS_CHANGED",
                    oldValue: JSON.stringify({
                        status: complaint.status,
                        resolutionReason: complaint.resolutionReason,
                        closedAt: complaint.closedAt?.toISOString() ?? null,
                    }),
                    newValue: JSON.stringify({
                        status,
                        resolutionReason: updated.resolutionReason,
                        closedAt: updated.closedAt?.toISOString() ?? null,
                    }),
                },
            });

            if (normalizedOrderResolution) {
                // Publish the member-facing resolution update as a real chat message.
                // This is created for both pending and completed outcomes; private notes
                // remain in complaint history only.
                const memberChatMessage = await tx.complaintMessage.create({
                    data: {
                        complaintId: ticketId,
                        senderType: ComplaintActorType.ADMIN,
                        senderAdminId: actorId,
                        messageType: ComplaintMessageType.MESSAGE,
                        content: normalizedOrderResolution.memberMessage,
                    },
                    select: {
                        id: true,
                    },
                });

                await tx.complaintHistory.create({
                    data: {
                        complaintId: ticketId,
                        actorType: ComplaintActorType.ADMIN,
                        actorAdminId: actorId,
                        action: "ADMIN_REPLIED",
                        oldValue: null,
                        newValue: JSON.stringify({
                            messageId: memberChatMessage.id.toString(),
                            messageType: ComplaintMessageType.MESSAGE,
                            source: "BUSINESS_RESOLUTION",
                        }),
                        createdAt: now,
                    },
                });

                await tx.complaintHistory.create({
                    data: {
                        complaintId: ticketId,
                        actorType: ComplaintActorType.ADMIN,
                        actorAdminId: actorId,
                        action: complaint.category === "ORDER" ? "ORDER_RESOLUTION_RECORDED" : "BUSINESS_RESOLUTION_RECORDED",
                        oldValue: null,
                        newValue: JSON.stringify({
                            outcomeCode: normalizedOrderResolution.outcomeCode,
                            outcomeLabel: normalizedOrderResolution.outcomeLabel,
                            executionStatus: normalizedOrderResolution.executionStatus,
                            resultSummary: normalizedOrderResolution.resultSummary,
                            memberMessage: normalizedOrderResolution.memberMessage,
                            recordedAt: now.toISOString(),
                        }),
                        createdAt: now,
                    },
                });
                if (normalizedOrderResolution.internalNote) {
                    await tx.complaintHistory.create({
                        data: {
                            complaintId: ticketId,
                            actorType: ComplaintActorType.ADMIN,
                            actorAdminId: actorId,
                            action: complaint.category === "ORDER" ? "ORDER_RESOLUTION_INTERNAL_NOTE" : "BUSINESS_RESOLUTION_INTERNAL_NOTE",
                            oldValue: null,
                            newValue: JSON.stringify({ note: normalizedOrderResolution.internalNote }),
                            createdAt: now,
                        },
                    });
                }
            }

            return updated;
        });
    }

}

export const complaintService = new ComplaintService();
