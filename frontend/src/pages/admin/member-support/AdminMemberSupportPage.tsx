import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  getAdminComplaintById,
  getAdminComplaints,
  sendAdminComplaintMessage,
  assignAdminToComplaint,
  unassignAdminFromComplaint,
  transferAdminComplaint,
  getActiveAdmins,
  updateAdminComplaintStatus,
  recallAdminComplaintMessage,
  sendAdminComplaintMessageWithAttachment,
  downloadAdminComplaintAttachment,
  getPendingAdminBankTransactions,
  executeAdminComplaintAccountAction,
  updateAdminComplaintAccountProfile,
  executeAdminComplaintOrderAction,
  approveAdminComplaintPayment,
  rejectAdminComplaintPayment,
  getAdminComplaintCommissionCandidates,
  createAdminComplaintCommission,
  approveAdminComplaintCommission,
  payAdminComplaintCommission,
  executeAdminComplaintWithdrawalAction,
  type AdminMissingCommissionOrder,
  type ActiveAdminOption,
  type AdminComplaintDetail,
  type AdminComplaintListItem,
  type AdminPendingBankTransaction,
} from "../../../services/api/admin-complaint.api";

import { createAdminFinancialAdjustment, confirmAdminFinancialAdjustment } from "../../../services/api/admin-wallet.api";
import { getAdminCommissionById } from "../../../services/api/admin-commission.api";
import { getAdminWithdrawalById } from "../../../services/api/admin-withdrawal.api";
import { getAccessToken } from "../../../utils/auth";
import "./AdminMemberSupportPage.css";

const ORDER_CONFIRMATION_MESSAGE = "__ORDER_CONFIRMATION_CARD__";

const BUSINESS_RESOLUTION_OPTIONS: Record<string, Record<string, { value: string; label: string }[]>> = {
  PAYMENT: {
    "Kiểm tra nạp tiền": [{ value: "TOPUP_CONFIRMED", label: "Đã xác nhận nạp tiền" }, { value: "TOPUP_PENDING", label: "Đang đối soát giao dịch" }, { value: "TOPUP_REJECTED", label: "Không tìm thấy giao dịch hợp lệ" }, { value: "TOPUP_REFUNDED", label: "Đã hoàn/điều chỉnh giao dịch" }, { value: "OTHER", label: "Phương án khác" }],
    "Đã thanh toán nhưng đơn hàng chưa cập nhật": [{ value: "PAYMENT_CONFIRMED", label: "Đã xác nhận thanh toán và cập nhật đơn" }, { value: "SYNC_PENDING", label: "Đang đồng bộ trạng thái thanh toán" }, { value: "PAYMENT_NOT_FOUND", label: "Chưa tìm thấy giao dịch" }, { value: "OTHER", label: "Phương án khác" }],
    "Bị trừ tiền nhưng giao dịch chưa được ghi nhận": [{ value: "RECONCILED", label: "Đã đối soát và ghi nhận giao dịch" }, { value: "BANK_INVESTIGATION", label: "Đang xác minh với ngân hàng/đối tác" }, { value: "REFUND_INITIATED", label: "Đã khởi tạo hoàn tiền" }, { value: "NO_DEBIT_FOUND", label: "Không ghi nhận khoản trừ tiền" }, { value: "OTHER", label: "Phương án khác" }],
  },
  WALLET: {
    "Kiểm tra biến động số dư ví": [{ value: "WALLET_RECONCILED", label: "Đã đối soát số dư ví" }, { value: "ADJUSTMENT_MADE", label: "Đã điều chỉnh số dư" }, { value: "TRANSACTION_PENDING", label: "Đang xác minh giao dịch" }, { value: "NO_ERROR", label: "Số dư và giao dịch chính xác" }, { value: "OTHER", label: "Phương án khác" }],
    "Số dư ví không chính xác": [{ value: "BALANCE_CORRECTED", label: "Đã điều chỉnh số dư chính xác" }, { value: "LEDGER_REVIEW", label: "Đang rà soát sổ giao dịch" }, { value: "NO_ERROR", label: "Không phát hiện sai lệch" }, { value: "OTHER", label: "Phương án khác" }],
    "Giao dịch ví không rõ nguồn gốc": [{ value: "TRANSACTION_IDENTIFIED", label: "Đã xác định nguồn giao dịch" }, { value: "SECURITY_REVIEW", label: "Đang kiểm tra bảo mật" }, { value: "TRANSACTION_REVERSED", label: "Đã đảo/điều chỉnh giao dịch" }, { value: "OTHER", label: "Phương án khác" }],
  },
  COMMISSION: {
    "Hoa hồng chưa được ghi nhận": [{ value: "COMMISSION_RECORDED", label: "Đã ghi nhận hoa hồng" }, { value: "ELIGIBILITY_REVIEW", label: "Đang kiểm tra điều kiện ghi nhận" }, { value: "NOT_ELIGIBLE", label: "Chưa đủ điều kiện nhận hoa hồng" }, { value: "OTHER", label: "Phương án khác" }],
    "Hoa hồng chưa được thanh toán": [{ value: "COMMISSION_PAID", label: "Đã thanh toán hoa hồng" }, { value: "PAYOUT_PENDING", label: "Đang chờ kỳ thanh toán" }, { value: "PAYOUT_REVIEW", label: "Đang đối soát thanh toán" }, { value: "OTHER", label: "Phương án khác" }],
    "Số tiền hoa hồng không chính xác": [{ value: "COMMISSION_ADJUSTED", label: "Đã điều chỉnh hoa hồng" }, { value: "CALCULATION_REVIEW", label: "Đang kiểm tra cách tính" }, { value: "CALCULATION_CORRECT", label: "Số tiền được tính chính xác" }, { value: "OTHER", label: "Phương án khác" }],
  },
  WITHDRAWAL: {
    "Kiểm tra tình trạng rút tiền": [{ value: "WITHDRAWAL_COMPLETED", label: "Lệnh rút tiền đã hoàn tất" }, { value: "WITHDRAWAL_PROCESSING", label: "Lệnh đang được xử lý" }, { value: "WITHDRAWAL_REJECTED", label: "Lệnh bị từ chối theo điều kiện áp dụng" }, { value: "OTHER", label: "Phương án khác" }],
    "Đã rút tiền nhưng chưa nhận được tiền": [{ value: "BANK_TRACE", label: "Đang tra soát với ngân hàng" }, { value: "TRANSFER_CONFIRMED", label: "Đã xác nhận chuyển tiền thành công" }, { value: "TRANSFER_REISSUED", label: "Đã thực hiện chuyển lại" }, { value: "OTHER", label: "Phương án khác" }],
    "Lệnh rút tiền bị từ chối": [{ value: "REJECTION_EXPLAINED", label: "Đã xác minh và giải thích lý do từ chối" }, { value: "WITHDRAWAL_REOPENED", label: "Đã mở lại/yêu cầu tạo lệnh mới" }, { value: "DETAILS_CORRECTION", label: "Cần cập nhật thông tin nhận tiền" }, { value: "OTHER", label: "Phương án khác" }],
  },
  REF: {
    "Kiểm tra thành viên được giới thiệu": [{ value: "REFERRAL_CONFIRMED", label: "Đã xác nhận thành viên giới thiệu" }, { value: "REFERRAL_REVIEW", label: "Đang kiểm tra liên kết giới thiệu" }, { value: "REFERRAL_NOT_FOUND", label: "Không tìm thấy dữ liệu giới thiệu" }, { value: "OTHER", label: "Phương án khác" }],
    "Thành viên giới thiệu chưa được ghi nhận": [{ value: "REFERRAL_ADDED", label: "Đã bổ sung ghi nhận giới thiệu" }, { value: "REFERRAL_SYNC", label: "Đang đồng bộ dữ liệu" }, { value: "NOT_ELIGIBLE", label: "Không đủ điều kiện ghi nhận" }, { value: "OTHER", label: "Phương án khác" }],
    "Quyền lợi giới thiệu chưa chính xác": [{ value: "BENEFIT_CORRECTED", label: "Đã điều chỉnh quyền lợi" }, { value: "BENEFIT_REVIEW", label: "Đang kiểm tra quyền lợi" }, { value: "BENEFIT_CORRECT", label: "Quyền lợi được áp dụng chính xác" }, { value: "OTHER", label: "Phương án khác" }],
  },
  ACCOUNT: { DEFAULT: [{ value: "ACCOUNT_UPDATED", label: "Đã cập nhật tài khoản" }, { value: "ACCESS_RESTORED", label: "Đã khôi phục quyền truy cập" }, { value: "SECURITY_REVIEW", label: "Đang xác minh bảo mật" }, { value: "NO_ERROR", label: "Không phát hiện lỗi" }, { value: "OTHER", label: "Phương án khác" }] },
  FEEDBACK: { DEFAULT: [{ value: "FEEDBACK_RECORDED", label: "Đã ghi nhận góp ý" }, { value: "FEEDBACK_REVIEW", label: "Đang xem xét góp ý" }, { value: "FEEDBACK_ACTIONED", label: "Đã thực hiện cải thiện" }, { value: "OTHER", label: "Phương án khác" }] },
  OTHER: { DEFAULT: [{ value: "ISSUE_RESOLVED", label: "Đã xử lý vấn đề" }, { value: "INVESTIGATING", label: "Đang xác minh" }, { value: "GUIDANCE_SENT", label: "Đã gửi hướng dẫn" }, { value: "OTHER", label: "Phương án khác" }] },
};

function getBusinessResolutionOptions(category: string, subject: string) {
  return ORDER_RESOLUTION_OPTIONS[subject]
    ?? BUSINESS_RESOLUTION_OPTIONS[category]?.[subject]
    ?? BUSINESS_RESOLUTION_OPTIONS[category]?.DEFAULT
    ?? [{ value: "OTHER", label: "Phương án khác" }];
}

const ORDER_RESOLUTION_OPTIONS: Record<string, { value: string; label: string }[]> = {
  "Theo dõi tiến trình đơn hàng": [
    { value: "DELIVERY_PENDING", label: "Đơn hàng chưa được giao, tiếp tục theo dõi" },
    { value: "REDELIVERY", label: "Yêu cầu giao hàng lại" },
    { value: "MISDELIVERED", label: "Xác định giao nhầm, đang thu hồi/giao lại" },
    { value: "LOST", label: "Xác nhận thất lạc, chuyển phương án bồi hoàn/thay thế" },
    { value: "DELIVERED_CONFIRMED", label: "Đã xác minh giao đúng người nhận" },
    { value: "OTHER", label: "Phương án khác" },
  ],
  "Vấn đề khi nhận hàng": [
    { value: "MISSING_ITEMS_SENT", label: "Bổ sung sản phẩm/phụ kiện còn thiếu" },
    { value: "REPLACEMENT", label: "Đổi sản phẩm mới" },
    { value: "REFUND", label: "Hoàn tiền theo chính sách" },
    { value: "CARRIER_CLAIM", label: "Đang xử lý khiếu nại với đơn vị vận chuyển" },
    { value: "NO_FAULT", label: "Không xác định được lỗi sau khi đối chiếu" },
    { value: "OTHER", label: "Phương án khác" },
  ],
  "Sai sót thông tin đơn hàng": [
    { value: "UPDATED", label: "Đã cập nhật thông tin đơn hàng" },
    { value: "CARRIER_CHANGE_REQUESTED", label: "Đã yêu cầu đơn vị vận chuyển điều chỉnh" },
    { value: "CANNOT_CHANGE", label: "Không thể điều chỉnh, đã thông báo phương án thay thế" },
    { value: "ORDER_CORRECTION", label: "Đã điều chỉnh dữ liệu đơn hàng" },
    { value: "CANCEL_REORDER", label: "Hủy đơn và hướng dẫn tạo đơn mới" },
    { value: "NO_ERROR", label: "Thông tin đơn hàng chính xác, không phát hiện sai sót" },
    { value: "OTHER", label: "Phương án khác" },
  ],
};

function parseOrderResolution(value: string | null) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    if (typeof parsed.outcomeLabel !== "string" || typeof parsed.resultSummary !== "string") return null;
    return parsed as { outcomeCode: string; outcomeLabel: string; executionStatus: "PENDING" | "COMPLETED"; resultSummary: string; memberMessage: string; internalNote?: string; recordedAt?: string };
  } catch { return null; }
}

const pageConfig = {
  "/admin/member-support": {
    title: "Xử lý khiếu nại",
    description:
      "Quản lý và theo dõi các yêu cầu hỗ trợ, khiếu nại của thành viên.",
  },
  "/admin/member-support/payments": {
    title: "Khiếu nại thanh toán",
    description:
      "Tiếp nhận, xác minh và xử lý các khiếu nại liên quan đến giao dịch, nạp tiền và thanh toán.",
  },
  "/admin/member-support/returns": {
    title: "Khiếu nại đổi trả hàng",
    description:
      "Theo dõi khiếu nại đổi trả và kết nối với quy trình Return / Refund hiện có.",
  },
  "/admin/member-support/feedback": {
    title: "Góp ý thành viên",
    description:
      "Tiếp nhận và theo dõi các góp ý, phản hồi từ thành viên.",
  },
};

type StatusFilter = "ALL" | "OPEN";

function getAdminIdFromAccessToken(
  accessToken: string | null,
): string | null {
  if (!accessToken) {
    return null;
  }

  try {
    const payload = accessToken.split(".")[1];

    if (!payload) {
      return null;
    }

    const base64 = payload
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const decoded = JSON.parse(
      window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")),
    ) as { adminId?: unknown; role?: unknown };

    if (
      typeof decoded.adminId !== "string" ||
      decoded.role !== "ADMIN" ||
      !/^[1-9]\d*$/.test(decoded.adminId)
    ) {
      return null;
    }

    return decoded.adminId;
  } catch {
    return null;
  }
}

function getComplaintCategoryLabel(
  category: AdminComplaintListItem["category"],
) {
  const labels: Record<AdminComplaintListItem["category"], string> = {
    ORDER: "Đơn hàng",
    PAYMENT: "Thanh toán",
    RETURN: "Đổi trả",
    WALLET: "Ví",
    COMMISSION: "Hoa hồng",
    WITHDRAWAL: "Rút tiền",
    ACCOUNT: "Tài khoản",
    FEEDBACK: "Góp ý",
    REF: "Giới thiệu",
    OTHER: "Khác",
  };

  return labels[category];
}

function getComplaintCategoryClass(
  category: AdminComplaintListItem["category"],
) {
  const classes: Record<AdminComplaintListItem["category"], string> = {
    ORDER: "other",
    PAYMENT: "payment",
    RETURN: "returns",
    WALLET: "payment",
    COMMISSION: "other",
    WITHDRAWAL: "payment",
    ACCOUNT: "other",
    FEEDBACK: "feedback",
    REF: "other",
    OTHER: "other",
  };

  return classes[category];
}

function getComplaintStatusLabel(
  status: AdminComplaintListItem["status"],
) {
  const labels: Record<AdminComplaintListItem["status"], string> = {
    PENDING: "Chờ xử lý",
    IN_PROGRESS: "Đang xử lý",
    RESOLVED: "Đã giải quyết",
    REJECTED: "Đã từ chối",
  };

  return labels[status];
}

function getComplaintStatusClass(
  status: AdminComplaintListItem["status"],
) {
  const classes: Record<AdminComplaintListItem["status"], string> = {
    PENDING: "waiting",
    IN_PROGRESS: "processing",
    RESOLVED: "resolved",
    REJECTED: "open",
  };

  return classes[status];
}

function isComplaintResponseOverdue(complaint: {
  responsePending: boolean;
  responseDueAt: string | null;
  status: AdminComplaintListItem["status"];
}) {
  return complaint.responsePending &&
    complaint.status !== "RESOLVED" &&
    complaint.status !== "REJECTED" &&
    !!complaint.responseDueAt &&
    new Date(complaint.responseDueAt).getTime() <= Date.now();
}

function formatComplaintTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function AdminMemberSupportPage() {
  const location = useLocation();
  const currentPath = location.pathname;

  const [complaints, setComplaints] = useState<AdminComplaintListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [selectedComplaintId, setSelectedComplaintId] = useState<
    string | null
  >(null);
  const [selectedComplaint, setSelectedComplaint] =
    useState<AdminComplaintDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [showEarlierMessages, setShowEarlierMessages] = useState(false);
  const [showProcessingModal, setShowProcessingModal] = useState(false);
  const [showTicketInfo, setShowTicketInfo] = useState(false);
  const [showActivityHistory, setShowActivityHistory] = useState(false);
  const [showClosedHistory, setShowClosedHistory] = useState(false);

  const [activeAdmins, setActiveAdmins] = useState<ActiveAdminOption[]>([]);
  const [selectedAdminId, setSelectedAdminId] = useState("");
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [assignmentSuccess, setAssignmentSuccess] = useState("");
  const currentAdminId = getAdminIdFromAccessToken(getAccessToken("ADMIN"));
  const canRejoinSelectedComplaint = !!currentAdminId && !!selectedComplaint && !selectedComplaint.assignments.some((assignment) => assignment.adminId === currentAdminId) && selectedComplaint.histories.some((history) => history.action === "ADMIN_LEFT" && history.actorAdminId === currentAdminId);

  const [messageContent, setMessageContent] = useState("");
  const [messageType, setMessageType] =
    useState<"MESSAGE" | "INTERNAL_NOTE">("MESSAGE");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [messageError, setMessageError] = useState("");

  const [selectedAttachment, setSelectedAttachment] = useState<File | null>(
    null,
  );
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  const [recallingMessageId, setRecallingMessageId] = useState<string | null>(
    null,
  );
  const [recallError, setRecallError] = useState<{
    messageId: string;
    text: string;
  } | null>(null);

  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [statusSuccess, setStatusSuccess] = useState("");
  const [orderResolutionOutcome, setOrderResolutionOutcome] = useState("");
  const [orderResolutionExecution, setOrderResolutionExecution] = useState<"PENDING" | "COMPLETED">("PENDING");
  const [orderResolutionSummary, setOrderResolutionSummary] = useState("");
  const [orderResolutionMemberMessage, setOrderResolutionMemberMessage] = useState("");
  const [orderResolutionInternalNote, setOrderResolutionInternalNote] = useState("");
  const [orderResolutionError, setOrderResolutionError] = useState("");
  const [orderResolutionSaving, setOrderResolutionSaving] = useState(false);

  const [walletAdjustmentDirection, setWalletAdjustmentDirection] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [walletAdjustmentAmount, setWalletAdjustmentAmount] = useState("");
  const [walletAdjustmentReason, setWalletAdjustmentReason] = useState<"MEMBER_COMPLAINT" | "FRANCHISE_COMPLAINT" | "TRANSACTION_CORRECTION" | "COMPENSATION" | "OTHER">("MEMBER_COMPLAINT");
  const [walletAdjustmentNote, setWalletAdjustmentNote] = useState("");
  const [walletAdjustmentTicketCode, setWalletAdjustmentTicketCode] = useState("");
  const [walletAdjustmentStatus, setWalletAdjustmentStatus] = useState<"PENDING" | "COMPLETED" | "EXPIRED" | "">("");
  const [walletAdjustmentPassword, setWalletAdjustmentPassword] = useState("");
  const [walletAdjustmentError, setWalletAdjustmentError] = useState("");
  const [walletAdjustmentLoading, setWalletAdjustmentLoading] = useState(false);

  const [commissionActionStatus, setCommissionActionStatus] = useState<"PENDING" | "APPROVED" | "PAID" | "">("");
  const [commissionActionLoading, setCommissionActionLoading] = useState(false);
  const [commissionActionError, setCommissionActionError] = useState("");
  const [commissionCandidates, setCommissionCandidates] = useState<AdminMissingCommissionOrder[]>([]);
  const [commissionCandidatesLoading, setCommissionCandidatesLoading] = useState(false);
  const [selectedCommissionOrderId, setSelectedCommissionOrderId] = useState("");
  const [withdrawalActionStatus, setWithdrawalActionStatus] = useState<"PENDING" | "APPROVED" | "REJECTED" | "COMPLETED" | "">("");
  const [withdrawalActionLoading, setWithdrawalActionLoading] = useState(false);
  const [withdrawalActionError, setWithdrawalActionError] = useState("");
  const [withdrawalRejectNote, setWithdrawalRejectNote] = useState("");
  const [accountActionLoading, setAccountActionLoading] = useState(false);
  const [accountActionError, setAccountActionError] = useState("");
  const [accountFullName, setAccountFullName] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountPhone, setAccountPhone] = useState("");
  const [orderActionLoading, setOrderActionLoading] = useState(false);
  const [orderActionError, setOrderActionError] = useState("");
  const [orderActionStatus, setOrderActionStatus] = useState("");

  const [pendingTopUpTransactions, setPendingTopUpTransactions] = useState<AdminPendingBankTransaction[]>([]);
  const [topUpTransactionsLoading, setTopUpTransactionsLoading] = useState(false);
  const [topUpTransactionsError, setTopUpTransactionsError] = useState("");
  const [selectedTopUpBankTransactionId, setSelectedTopUpBankTransactionId] = useState("");
  const [topUpAdminNote, setTopUpAdminNote] = useState("");
  const [topUpRejectReason, setTopUpRejectReason] = useState("");
  const [topUpActionLoading, setTopUpActionLoading] = useState(false);
  const [topUpActionCompleted, setTopUpActionCompleted] = useState(false);
  const [topUpActionMessage, setTopUpActionMessage] = useState("");


  async function loadComplaints(search = searchTerm) {
    const accessToken = getAccessToken("ADMIN");

    if (!accessToken) {
      setError("Phiên đăng nhập không hợp lệ.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result = await getAdminComplaints(accessToken, {
        search,
        page: 1,
        pageSize: 50,
      });

      setComplaints(result.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách khiếu nại.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadComplaintDetail(complaintId: string) {
    const accessToken = getAccessToken("ADMIN");

    if (!accessToken) {
      setDetailError("Phiên đăng nhập không hợp lệ.");
      return;
    }

    try {
      setSelectedComplaintId(complaintId);
      setSelectedComplaint(null);
      setShowEarlierMessages(false);
      setShowClosedHistory(false);
      setShowProcessingModal(false);

      setDetailLoading(true);
      setDetailError("");

      setAssignmentError("");
      setAssignmentSuccess("");
      setMessageError("");
      setStatusError("");
      setStatusSuccess("");
      setOrderResolutionOutcome("");
      setOrderResolutionExecution("PENDING");
      setOrderResolutionSummary("");
      setOrderResolutionMemberMessage("");
      setOrderResolutionInternalNote("");
      setOrderResolutionError("");
      setSelectedAdminId("");
      setPendingTopUpTransactions([]);
      setTopUpTransactionsError("");
      setSelectedTopUpBankTransactionId("");
      setTopUpAdminNote("");
      setTopUpRejectReason("");
      setTopUpActionCompleted(false);
      setTopUpActionMessage("");

      const detail = await getAdminComplaintById(
        accessToken,
        complaintId,
      );

      setSelectedComplaint(detail);
      setOrderActionStatus(detail.details?.orderStatusCode ?? "");
      setAccountActionError("");
      setAccountFullName(detail.account.person.fullName ?? "");
      setAccountEmail(detail.account.email ?? "");
      setAccountPhone(detail.account.phone ?? "");
      setOrderActionError("");
      const walletAdjustmentHistory = [...detail.histories]
        .filter((history) => ["WALLET_ADJUSTMENT_CREATED", "WALLET_ADJUSTMENT_COMPLETED", "WALLET_ADJUSTMENT_EXPIRED"].includes(history.action))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const latestWalletAdjustment = walletAdjustmentHistory[0];
      if (latestWalletAdjustment?.newValue) {
        try {
          const adjustment = JSON.parse(latestWalletAdjustment.newValue) as {
            ticketCode?: string; direction?: "CREDIT" | "DEBIT"; amount?: string;
            reason?: typeof walletAdjustmentReason; note?: string | null; expiresAt?: string;
          };
          setWalletAdjustmentTicketCode(adjustment.ticketCode ?? "");
          setWalletAdjustmentDirection(adjustment.direction ?? "CREDIT");
          setWalletAdjustmentAmount(adjustment.amount ?? "");
          setWalletAdjustmentReason(adjustment.reason ?? "MEMBER_COMPLAINT");
          setWalletAdjustmentNote(adjustment.note ?? "");
          const walletAdjustmentWasCompleted = walletAdjustmentHistory.some((history) =>
            history.action === "WALLET_ADJUSTMENT_COMPLETED" &&
            !!history.newValue?.includes(adjustment.ticketCode ?? ""),
          );
          const walletAdjustmentWasExpired = walletAdjustmentHistory.some((history) =>
            history.action === "WALLET_ADJUSTMENT_EXPIRED" &&
            !!history.newValue?.includes(adjustment.ticketCode ?? ""),
          );
          setWalletAdjustmentStatus(
            walletAdjustmentWasCompleted
              ? "COMPLETED"
              : walletAdjustmentWasExpired || (adjustment.expiresAt && new Date(adjustment.expiresAt).getTime() <= Date.now())
                ? "EXPIRED"
                : "PENDING",
          );
        } catch {
          setWalletAdjustmentTicketCode("");
          setWalletAdjustmentStatus("");
        }
      } else {
        setWalletAdjustmentTicketCode("");
        setWalletAdjustmentStatus("");
        setWalletAdjustmentReason(detail.account.platform === "FRANCHISE" ? "FRANCHISE_COMPLAINT" : "MEMBER_COMPLAINT");
      }
      setCommissionActionError("");
      setWithdrawalActionError("");
      setWithdrawalRejectNote("");
      if (detail.category === "COMMISSION" && detail.details?.reference) {
        try {
          const commission = await getAdminCommissionById(accessToken, detail.details.reference);
          setCommissionActionStatus(commission.status);
        } catch (commissionError) {
          setCommissionActionStatus("");
          setCommissionActionError(commissionError instanceof Error ? commissionError.message : "Không thể tải trạng thái hoa hồng.");
        }
      } else {
        setCommissionActionStatus("");
      }
      if (detail.category === "COMMISSION" && detail.subject === "Hoa hồng chưa được ghi nhận" && !detail.details?.reference) {
        setCommissionCandidatesLoading(true);
        setCommissionCandidates([]);
        setSelectedCommissionOrderId("");
        try {
          const candidates = await getAdminComplaintCommissionCandidates(accessToken, detail.id);
          setCommissionCandidates(candidates);
        } catch (candidateError) {
          setCommissionActionError(candidateError instanceof Error ? candidateError.message : "Không thể tải đơn hàng đủ điều kiện ghi nhận hoa hồng.");
        } finally {
          setCommissionCandidatesLoading(false);
        }
      } else {
        setCommissionCandidates([]);
        setSelectedCommissionOrderId("");
      }
      if (detail.category === "WITHDRAWAL" && detail.details?.reference) {
        try {
          const withdrawal = await getAdminWithdrawalById(accessToken, detail.details.reference);
          setWithdrawalActionStatus(withdrawal.status);
        } catch (withdrawalError) {
          setWithdrawalActionStatus("");
          setWithdrawalActionError(withdrawalError instanceof Error ? withdrawalError.message : "Không thể tải trạng thái rút tiền.");
        }
      } else {
        setWithdrawalActionStatus("");
      }

      if (detail.category === "PAYMENT" && detail.details?.reference) {
        setTopUpTransactionsLoading(true);
        try {
          const transactions = await getPendingAdminBankTransactions(accessToken);
          setPendingTopUpTransactions(transactions);
        } catch (topUpError) {
          setTopUpTransactionsError(topUpError instanceof Error ? topUpError.message : "Không thể tải giao dịch ngân hàng đang chờ.");
        } finally {
          setTopUpTransactionsLoading(false);
        }
      }
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Không thể tải chi tiết khiếu nại.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function publishTopUpResult(accessToken: string, content: string) {
    const isAssigned = selectedComplaint?.assignments.some(
      (assignment) => assignment.adminId === currentAdminId,
    );
    if (!selectedComplaint || !isAssigned) {
      setMessageContent(content);
      return;
    }
    try {
      const message = await sendAdminComplaintMessage(
        accessToken,
        selectedComplaint.id,
        { content, messageType: "MESSAGE" },
      );
      setSelectedComplaint((previous) => previous
        ? { ...previous, messages: [...previous.messages, message] }
        : previous);
    } catch {
      setMessageContent(content);
      setMessageError("Giao dịch đã được xử lý, nhưng chưa gửi được phản hồi. Nội dung đã được đưa vào khung soạn tin.");
    }
  }

  async function handleApproveTopUp() {
    if (!selectedComplaint?.details?.reference || !selectedTopUpBankTransactionId) {
      setTopUpTransactionsError("Chọn giao dịch ngân hàng đã khớp nội dung chuyển khoản trước khi xác nhận.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setTopUpTransactionsError("Phiên đăng nhập không hợp lệ.");
      return;
    }
    try {
      setTopUpActionLoading(true);
      setTopUpTransactionsError("");
      const selectedBankTransaction = pendingTopUpTransactions.find((item) => item.id === selectedTopUpBankTransactionId);
      if (!selectedBankTransaction) {
        throw new Error("BANK_TRANSACTION_NOT_FOUND");
      }
      const expectedAmount = Number(selectedComplaint.details.amount ?? 0);
      const receivedAmount = Number(selectedBankTransaction.amount);
      if (selectedComplaint.subject === "Kiểm tra nạp tiền" && receivedAmount < expectedAmount) {
        const adjustment = await createAdminFinancialAdjustment(accessToken, {
          recipientAccountId: selectedComplaint.accountId,
          complaintId: selectedComplaint.id,
          bankTransactionId: selectedBankTransaction.id,
          direction: "CREDIT",
          amount: String(selectedBankTransaction.amount),
          reason: "MEMBER_COMPLAINT",
          note: [
            "Ngoại lệ nạp thiếu tiền qua khiếu nại.",
            `Số tiền yêu cầu: ${expectedAmount} VNĐ.`,
            `Số tiền ngân hàng thực nhận: ${receivedAmount} VNĐ.`,
            topUpAdminNote.trim(),
          ].filter(Boolean).join(" "),
        });
        setWalletAdjustmentDirection("CREDIT");
        setWalletAdjustmentAmount(String(selectedBankTransaction.amount));
        setWalletAdjustmentReason("MEMBER_COMPLAINT");
        setWalletAdjustmentNote(topUpAdminNote.trim());
        setWalletAdjustmentTicketCode(adjustment.ticketCode);
        setWalletAdjustmentStatus(adjustment.status);
        setWalletAdjustmentPassword("");
        setTopUpActionMessage("Đã tạo phiếu ngoại lệ. Số dư ví chưa thay đổi; cần một Admin khác xác nhận bằng mật khẩu.");
        return;
      }
      if (selectedComplaint.subject === "Kiểm tra nạp tiền" && receivedAmount > expectedAmount) {
        throw new Error("BANK_TRANSACTION_AMOUNT_MISMATCH");
      }
      await approveAdminComplaintPayment(
        accessToken,
        selectedComplaint.id,
        selectedTopUpBankTransactionId,
        topUpAdminNote.trim() || undefined,
      );
      const successMessage = selectedComplaint.subject === "Kiểm tra nạp tiền" ? "Đã xác nhận giao dịch và cộng tiền vào ví thành viên." : "Đã đối soát giao dịch và cập nhật trạng thái thanh toán đơn hàng.";
      setTopUpActionCompleted(true);
      setTopUpActionMessage(successMessage);
      await loadComplaints();
      try {
        await loadComplaintDetail(selectedComplaint.id);
        setTopUpActionCompleted(true);
        setTopUpActionMessage(successMessage);
      } catch {
        setTopUpTransactionsError("Giao dịch đã được xác nhận thành công, nhưng không thể tải lại chi tiết phiếu. Hãy làm mới trang để đồng bộ.");
      }
      try {
        await publishTopUpResult(accessToken, selectedComplaint.subject === "Kiểm tra nạp tiền" ? `Đã xác minh giao dịch nạp tiền ${selectedComplaint.details.referenceCode ?? ""} và cộng ${Number(selectedComplaint.details.amount ?? 0).toLocaleString("vi-VN")} VNĐ vào ví của bạn.` : "Đã đối soát giao dịch ngân hàng và cập nhật trạng thái thanh toán của đơn hàng.");
      } catch {
        setTopUpTransactionsError("Giao dịch đã được xác nhận thành công, nhưng hệ thống chưa gửi được tin nhắn thông báo. Admin có thể gửi thông báo thủ công trong khung chat.");
      }
    } catch (err) {
      setTopUpTransactionsError(err instanceof Error ? err.message : "Không thể xác nhận giao dịch nạp tiền.");
    } finally {
      setTopUpActionLoading(false);
    }
  }

  async function handleRejectTopUp() {
    const reason = topUpRejectReason.trim();
    if (!selectedComplaint?.details?.reference) return;
    if (!reason) {
      setTopUpTransactionsError("Vui lòng nhập lý do từ chối.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setTopUpTransactionsError("Phiên đăng nhập không hợp lệ.");
      return;
    }
    try {
      setTopUpActionLoading(true);
      setTopUpTransactionsError("");
      await rejectAdminComplaintPayment(accessToken, selectedComplaint.id, reason);
      setTopUpActionCompleted(true);
      setTopUpActionMessage("Đã từ chối lệnh nạp tiền. Lý do đã được lưu vào lịch sử xử lý giao dịch.");
      await loadComplaints();
      try {
        await loadComplaintDetail(selectedComplaint.id);
        setTopUpActionCompleted(true);
        setTopUpActionMessage("Đã từ chối lệnh nạp tiền. Lý do đã được lưu vào lịch sử xử lý giao dịch.");
      } catch {
        setTopUpTransactionsError("Lệnh nạp tiền đã bị từ chối thành công, nhưng không thể tải lại chi tiết phiếu. Hãy làm mới trang để đồng bộ.");
      }
      try {
        await publishTopUpResult(accessToken, `Lệnh nạp tiền của bạn chưa được chấp nhận. Lý do: ${reason}`);
      } catch {
        setTopUpTransactionsError("Lệnh nạp tiền đã bị từ chối thành công, nhưng hệ thống chưa gửi được tin nhắn thông báo. Admin có thể gửi thông báo thủ công trong khung chat.");
      }
    } catch (err) {
      setTopUpTransactionsError(err instanceof Error ? err.message : "Không thể từ chối lệnh nạp tiền.");
    } finally {
      setTopUpActionLoading(false);
    }
  }

  function handleExportComplaintHistory() {
    if (!selectedComplaint) return;
    const lines = [
      `PHIẾU HỖ TRỢ: ${selectedComplaint.ticketCode}`,
      `Thành viên: #${selectedComplaint.accountId}`,
      `Chủ đề: ${selectedComplaint.subject}`,
      `Trạng thái: ${getComplaintStatusLabel(selectedComplaint.status)}`,
      `Ngày tạo: ${new Date(selectedComplaint.createdAt).toLocaleString("vi-VN")}`,
      "",
      "=== NỘI DUNG TRAO ĐỔI ===",
      ...selectedComplaint.messages.map((message) => {
        const sender = message.senderType === "ADMIN" ? `Admin #${message.senderAdminId ?? ""}` : `Thành viên #${message.senderAccountId ?? selectedComplaint.accountId}`;
        const kind = message.messageType === "INTERNAL_NOTE" ? " [GHI CHÚ NỘI BỘ]" : "";
        return `[${new Date(message.createdAt).toLocaleString("vi-VN")}] ${sender}${kind}: ${message.content}`;
      }),
      "",
      "=== LỊCH SỬ HOẠT ĐỘNG ===",
      ...selectedComplaint.histories.map((history) => `[${new Date(history.createdAt).toLocaleString("vi-VN")}] ${history.action} · ${history.actorType === "ADMIN" ? `Admin #${history.actorAdminId ?? ""}` : `Thành viên #${history.actorAccountId ?? ""}`}`),
    ];
    const blob = new Blob(["\uFEFF", lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedComplaint.ticketCode}-lich-su-ho-tro.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function loadActiveAdmins() {
    const accessToken = getAccessToken("ADMIN");

    if (!accessToken) {
      setAssignmentError("Phiên đăng nhập không hợp lệ.");
      return;
    }

    try {
      setAssignmentError("");

      const admins = await getActiveAdmins(accessToken);

      setActiveAdmins(admins);
    } catch (err) {
      setAssignmentError(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách Admin.",
      );
    }
  }

  async function handleAssignAdmin() {
    const accessToken = getAccessToken("ADMIN");

    if (!accessToken || !selectedComplaintId) {
      setAssignmentError("Vui lòng chọn khiếu nại hợp lệ.");
      return;
    }

    if (!selectedAdminId) {
      setAssignmentError("Vui lòng chọn Admin tiếp nhận.");
      return;
    }

    try {
      setAssignmentLoading(true);
      setAssignmentError("");
      setAssignmentSuccess("");

      await assignAdminToComplaint(
        accessToken,
        selectedComplaintId,
        selectedAdminId,
      );

      await loadComplaintDetail(selectedComplaintId);
      await loadComplaints();

      setAssignmentSuccess("Phân công Admin thành công.");
      setSelectedAdminId("");
      await loadActiveAdmins();
    } catch (err) {
      setAssignmentError(
        err instanceof Error
          ? err.message
          : "Không thể phân công Admin.",
      );
    } finally {
      setAssignmentLoading(false);
    }
  }

  async function handleTransferAdmin() {
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken || !selectedComplaintId || !selectedAdminId) {
      setAssignmentError("Vui lòng chọn Admin tiếp nhận.");
      return;
    }
    if (!window.confirm("Bàn giao ticket và toàn bộ lịch sử cho Admin đã chọn?")) return;
    try {
      setAssignmentLoading(true);
      setAssignmentError("");
      setAssignmentSuccess("");
      await transferAdminComplaint(accessToken, selectedComplaintId, selectedAdminId);
      await loadComplaintDetail(selectedComplaintId);
      await loadComplaints();
      setSelectedAdminId("");
      setAssignmentSuccess("Đã bàn giao cho Admin mới. Lịch sử hội thoại được giữ nguyên.");
    } catch (err) {
      setAssignmentError(err instanceof Error ? err.message : "Không thể chuyển người phụ trách.");
    } finally {
      setAssignmentLoading(false);
    }
  }

  async function handleUnassignAdmin() {
    if (!selectedComplaintId || !selectedComplaint || !currentAdminId) return;
    const adminId = currentAdminId;
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setAssignmentError("Phiên đăng nhập không hợp lệ.");
      return;
    }
    try {
      setAssignmentLoading(true);
      setAssignmentError("");
      setAssignmentSuccess("");
      await unassignAdminFromComplaint(accessToken, selectedComplaintId, adminId);
      await loadComplaintDetail(selectedComplaintId);
      await loadComplaints();
      setAssignmentSuccess("Bạn đã rời hội thoại. Phiếu vẫn được lưu và có thể được Admin khác tiếp nhận.");
    } catch (err) {
      setAssignmentError(err instanceof Error ? err.message : "Không thể gỡ phân công.");
    } finally {
      setAssignmentLoading(false);
    }
  }

  async function handleUpdateAccountProfile() {
    if (!selectedComplaint || selectedComplaint.category !== "ACCOUNT") return;
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setAccountActionError("Chỉ Admin đang phụ trách mới được cập nhật hồ sơ tài khoản.");
      return;
    }
    if (!accountFullName.trim() && !accountEmail.trim() && !accountPhone.trim()) {
      setAccountActionError("Nhập ít nhất một thông tin cần cập nhật.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) { setAccountActionError("Phiên đăng nhập đã hết hạn."); return; }
    try {
      setAccountActionLoading(true);
      setAccountActionError("");
      await updateAdminComplaintAccountProfile(accessToken, selectedComplaint.id, {
        ...(accountFullName.trim() ? { fullName: accountFullName.trim() } : {}),
        ...(accountEmail.trim() ? { email: accountEmail.trim() } : {}),
        ...(accountPhone.trim() ? { phone: accountPhone.trim() } : {}),
      });
      await loadComplaintDetail(selectedComplaint.id);
      setStatusSuccess("Đã cập nhật thông tin hồ sơ tài khoản và lưu lịch sử.");
      await loadComplaints();
    } catch (err) {
      setAccountActionError(err instanceof Error ? err.message : "Không thể cập nhật hồ sơ tài khoản.");
    } finally { setAccountActionLoading(false); }
  }

  async function handleAccountStatusAction(action: "LOCK" | "UNLOCK") {
    if (!selectedComplaint || selectedComplaint.category !== "ACCOUNT") return;
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setAccountActionError("Chỉ Admin đang phụ trách mới được thay đổi trạng thái tài khoản.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) { setAccountActionError("Phiên đăng nhập đã hết hạn."); return; }
    try {
      setAccountActionLoading(true);
      setAccountActionError("");
      await executeAdminComplaintAccountAction(accessToken, selectedComplaint.id, action);
      await loadComplaintDetail(selectedComplaint.id);
      await loadComplaints();
      setStatusSuccess(action === "LOCK" ? "Đã khóa tài khoản thành viên." : "Đã mở khóa tài khoản thành viên.");
    } catch (err) {
      setAccountActionError(err instanceof Error ? err.message : "Không thể thay đổi trạng thái tài khoản.");
    } finally { setAccountActionLoading(false); }
  }

  async function handleOrderStatusAction(status: "CONFIRMED" | "PROCESSING" | "SHIPPING" | "DELIVERED" | "CANCELLED") {
    if (!selectedComplaint || selectedComplaint.category !== "ORDER" || !selectedComplaint.details?.reference) return;
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setOrderActionError("Chỉ Admin đang phụ trách mới được cập nhật đơn hàng.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) { setOrderActionError("Phiên đăng nhập đã hết hạn."); return; }
    const confirmed = window.confirm(
      status === "DELIVERED"
        ? "Xác nhận đơn hàng đã được giao thực tế? Thao tác này sẽ chốt tồn kho và có thể kích hoạt ghi nhận hoa hồng."
        : status === "CANCELLED"
          ? "Xác nhận hủy đơn hàng? Hệ thống sẽ giải phóng tồn kho đã giữ và hủy hướng dẫn thanh toán còn hiệu lực."
          : `Xác nhận cập nhật trạng thái đơn hàng sang ${status}?`,
    );
    if (!confirmed) return;
    try {
      setOrderActionLoading(true);
      setOrderActionError("");
      const result = await executeAdminComplaintOrderAction(accessToken, selectedComplaint.id, status);
      await loadComplaintDetail(selectedComplaint.id);
      await loadComplaints();
      setStatusSuccess(`Đã cập nhật đơn ${result.orderNumber} sang trạng thái ${result.status}.`);
    } catch (err) {
      setOrderActionError(err instanceof Error ? err.message : "Không thể cập nhật trạng thái đơn hàng.");
    } finally { setOrderActionLoading(false); }
  }

  async function handleCommissionAction(action: "approve" | "pay") {
    if (!selectedComplaint || selectedComplaint.category !== "COMMISSION" || !selectedComplaint.details?.reference) return;
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setCommissionActionError("Chỉ Admin đang phụ trách mới được xử lý hoa hồng.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setCommissionActionError("Phiên đăng nhập đã hết hạn.");
      return;
    }
    try {
      setCommissionActionLoading(true);
      setCommissionActionError("");
      if (action === "approve") {
        await approveAdminComplaintCommission(accessToken, selectedComplaint.id, selectedComplaint.details.reference);
      } else {
        await payAdminComplaintCommission(accessToken, selectedComplaint.id, selectedComplaint.details.reference);
      }
      await loadComplaintDetail(selectedComplaint.id);
      setStatusSuccess(action === "approve"
        ? "Đã duyệt hoa hồng sau khi hệ thống xác minh điều kiện."
        : "Đã thanh toán hoa hồng và cộng tiền vào ví người nhận.");
    } catch (err) {
      setCommissionActionError(err instanceof Error ? err.message : "Không thể xử lý hoa hồng.");
    } finally {
      setCommissionActionLoading(false);
    }
  }

  async function handleCreateMissingCommission() {
    if (!selectedComplaint || selectedComplaint.category !== "COMMISSION" || !selectedCommissionOrderId) {
      setCommissionActionError("Chọn đơn hàng đủ điều kiện trước khi ghi nhận hoa hồng.");
      return;
    }
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setCommissionActionError("Chỉ Admin đang phụ trách mới được ghi nhận hoa hồng.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) { setCommissionActionError("Phiên đăng nhập đã hết hạn."); return; }
    try {
      setCommissionActionLoading(true);
      setCommissionActionError("");
      await createAdminComplaintCommission(accessToken, selectedComplaint.id, selectedCommissionOrderId);
      await loadComplaintDetail(selectedComplaint.id);
      await loadComplaints();
      setStatusSuccess("Đã ghi nhận hoa hồng ở trạng thái chờ duyệt. Hệ thống sẽ tiếp tục kiểm tra điều kiện trước khi Admin duyệt.");
    } catch (err) {
      setCommissionActionError(err instanceof Error ? err.message : "Không thể ghi nhận hoa hồng từ đơn hàng.");
    } finally { setCommissionActionLoading(false); }
  }

  async function handleWithdrawalAction(action: "approve" | "reject" | "complete") {
    if (!selectedComplaint || selectedComplaint.category !== "WITHDRAWAL" || !selectedComplaint.details?.reference) return;
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setWithdrawalActionError("Chỉ Admin đang phụ trách mới được xử lý lệnh rút tiền.");
      return;
    }
    if (action === "reject" && !withdrawalRejectNote.trim()) {
      setWithdrawalActionError("Vui lòng nhập lý do từ chối lệnh rút tiền.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setWithdrawalActionError("Phiên đăng nhập đã hết hạn.");
      return;
    }
    try {
      setWithdrawalActionLoading(true);
      setWithdrawalActionError("");
      const id = selectedComplaint.details.reference;
      await executeAdminComplaintWithdrawalAction(
        accessToken,
        selectedComplaint.id,
        id,
        action === "approve" ? "APPROVE" : action === "reject" ? "REJECT" : "COMPLETE",
        action === "reject" ? withdrawalRejectNote.trim() : undefined,
      );
      await loadComplaintDetail(selectedComplaint.id);
      setStatusSuccess(
        action === "approve" ? "Đã duyệt lệnh rút tiền; lệnh đang chờ chi trả."
          : action === "reject" ? "Đã từ chối lệnh rút tiền và giải phóng số dư đã giữ."
            : "Đã hoàn tất ghi nhận chi trả trong hệ thống ngân hàng mô phỏng.",
      );
    } catch (err) {
      setWithdrawalActionError(err instanceof Error ? err.message : "Không thể xử lý lệnh rút tiền.");
    } finally {
      setWithdrawalActionLoading(false);
    }
  }

  async function handleCreateWalletAdjustment() {
    if (!selectedComplaint || selectedComplaint.category !== "WALLET") return;
    if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(walletAdjustmentAmount.trim()) || Number(walletAdjustmentAmount) <= 0) {
      setWalletAdjustmentError("Vui lòng nhập số tiền hợp lệ, tối đa 2 chữ số thập phân.");
      return;
    }
    if (walletAdjustmentReason === "OTHER" && !walletAdjustmentNote.trim()) {
      setWalletAdjustmentError("Vui lòng ghi rõ lý do điều chỉnh.");
      return;
    }
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setWalletAdjustmentError("Chỉ Admin đang phụ trách mới được tạo điều chỉnh.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setWalletAdjustmentError("Phiên đăng nhập đã hết hạn.");
      return;
    }
    try {
      setWalletAdjustmentLoading(true);
      setWalletAdjustmentError("");
      const adjustment = await createAdminFinancialAdjustment(accessToken, {
        recipientAccountId: selectedComplaint.accountId,
        complaintId: selectedComplaint.id,
        direction: walletAdjustmentDirection,
        amount: walletAdjustmentAmount.trim(),
        reason: walletAdjustmentReason,
        note: walletAdjustmentNote.trim() || undefined,
      });
      setWalletAdjustmentTicketCode(adjustment.ticketCode);
      setWalletAdjustmentStatus(adjustment.status);
      setWalletAdjustmentPassword("");
      setStatusSuccess("Đã tạo phiếu điều chỉnh ví. Số dư chưa thay đổi; cần xác nhận bằng mật khẩu Admin.");
    } catch (err) {
      setWalletAdjustmentError(err instanceof Error ? err.message : "Không thể tạo phiếu điều chỉnh ví.");
    } finally {
      setWalletAdjustmentLoading(false);
    }
  }

  async function handleConfirmWalletAdjustment() {
    if (!selectedComplaint || !walletAdjustmentTicketCode) return;
    if (!walletAdjustmentPassword) {
      setWalletAdjustmentError("Vui lòng nhập mật khẩu Admin để xác nhận giao dịch.");
      return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setWalletAdjustmentError("Phiên đăng nhập đã hết hạn.");
      return;
    }
    try {
      setWalletAdjustmentLoading(true);
      setWalletAdjustmentError("");
      const adjustment = await confirmAdminFinancialAdjustment(
        accessToken,
        walletAdjustmentTicketCode,
        walletAdjustmentPassword,
      );
      setWalletAdjustmentStatus(adjustment.status);
      setWalletAdjustmentPassword("");
      await loadComplaintDetail(selectedComplaint.id);
      await loadComplaints();
      if (selectedComplaint.category === "PAYMENT") {
        const successMessage = `Đã ghi nhận số tiền thực nhận ${Number(adjustment.amount).toLocaleString("vi-VN")} VNĐ và cộng đúng số tiền này vào ví thành viên. Lệnh nạp tiền đã đóng với trạng thái COMPLETED.`;
        setTopUpActionCompleted(adjustment.status === "COMPLETED");
        setTopUpActionMessage(successMessage);
        if (adjustment.status === "COMPLETED") {
          await publishTopUpResult(accessToken, successMessage);
        }
      }
      setStatusSuccess(
        adjustment.status === "COMPLETED"
          ? `Đã ${adjustment.direction === "CREDIT" ? "cộng" : "trừ"} ${Number(adjustment.amount).toLocaleString("vi-VN")} VNĐ vào ví thành viên.`
          : "Phiếu điều chỉnh chưa được hoàn tất.",
      );
    } catch (err) {
      if (err instanceof Error && err.message === "ADJUSTMENT_EXPIRED" && selectedComplaint) {
        await loadComplaintDetail(selectedComplaint.id);
      }
      setWalletAdjustmentError(err instanceof Error ? err.message : "Không thể xác nhận điều chỉnh ví.");
    } finally {
      setWalletAdjustmentLoading(false);
    }
  }

  async function handleSaveOrderResolution() {
    if (!selectedComplaint || selectedComplaint.category === "RETURN") return;
    const options = getBusinessResolutionOptions(selectedComplaint.category, selectedComplaint.subject);
    const outcome = options.find((option) => option.value === orderResolutionOutcome);
    if (!outcome) { setOrderResolutionError("Vui lòng chọn kết quả xử lý."); return; }
    if (
      selectedComplaint.category === "WALLET" &&
      orderResolutionExecution === "COMPLETED" &&
      walletAdjustmentStatus === "PENDING"
    ) {
      setOrderResolutionError("Phiếu điều chỉnh ví vẫn đang chờ xác nhận. Hãy xác nhận hoặc đợi phiếu hết hạn trước khi hoàn tất khiếu nại.");
      return;
    }
    if (
      selectedComplaint.category === "WALLET" &&
      ["ADJUSTMENT_MADE", "BALANCE_CORRECTED", "TRANSACTION_REVERSED"].includes(outcome.value) &&
      walletAdjustmentStatus !== "COMPLETED"
    ) {
      setOrderResolutionError("Bạn cần thực hiện và xác nhận điều chỉnh ví thành công trước khi ghi nhận nghiệp vụ này là đã xử lý.");
      return;
    }
    if (
      selectedComplaint.category === "COMMISSION" &&
      orderResolutionExecution === "COMPLETED" &&
      ["PENDING", "APPROVED"].includes(commissionActionStatus)
    ) {
      setOrderResolutionError("Hoa hồng vẫn đang chờ duyệt hoặc thanh toán. Hãy xử lý giao dịch thực tế trước khi hoàn tất khiếu nại.");
      return;
    }
    if (
      selectedComplaint.category === "COMMISSION" &&
      outcome.value === "COMMISSION_PAID" &&
      commissionActionStatus !== "PAID"
    ) {
      setOrderResolutionError("Chỉ có thể ghi nhận hoa hồng đã thanh toán sau khi thao tác thanh toán thực tế thành công.");
      return;
    }
    if (
      selectedComplaint.category === "COMMISSION" &&
      outcome.value === "COMMISSION_RECORDED" &&
      commissionActionStatus !== "APPROVED" &&
      commissionActionStatus !== "PAID"
    ) {
      setOrderResolutionError("Hoa hồng chưa được duyệt trong phân hệ nghiệp vụ.");
      return;
    }
    if (
      selectedComplaint.category === "WITHDRAWAL" &&
      orderResolutionExecution === "COMPLETED" &&
      !["COMPLETED", "REJECTED"].includes(withdrawalActionStatus)
    ) {
      setOrderResolutionError("Lệnh rút tiền chưa được chi trả hoặc từ chối thực tế. Không thể đóng khiếu nại ở trạng thái này.");
      return;
    }
    if (
      selectedComplaint.category === "WITHDRAWAL" &&
      outcome.value === "WITHDRAWAL_COMPLETED" &&
      withdrawalActionStatus !== "COMPLETED"
    ) {
      setOrderResolutionError("Chỉ có thể ghi nhận rút tiền hoàn tất sau khi giao dịch chi trả thành công.");
      return;
    }
    if (
      selectedComplaint.category === "WITHDRAWAL" &&
      outcome.value === "WITHDRAWAL_REJECTED" &&
      withdrawalActionStatus !== "REJECTED"
    ) {
      setOrderResolutionError("Hãy thực hiện thao tác từ chối lệnh rút tiền trước khi ghi nhận kết quả này.");
      return;
    }
    if (!orderResolutionSummary.trim() || !orderResolutionMemberMessage.trim()) {
      setOrderResolutionError("Vui lòng nhập kết quả thực tế và nội dung thông báo cho thành viên."); return;
    }
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setOrderResolutionError("Chỉ Admin đang phụ trách mới có thể ghi nhận kết quả."); return;
    }
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) { setOrderResolutionError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."); return; }
    try {
      setOrderResolutionSaving(true);
      setOrderResolutionError("");
      await updateAdminComplaintStatus(accessToken, selectedComplaint.id, {
        status: orderResolutionExecution === "COMPLETED" ? "RESOLVED" : "IN_PROGRESS",
        resolutionReason: orderResolutionSummary.trim(),
        resolutionDetails: {
          outcomeCode: outcome.value,
          outcomeLabel: outcome.label,
          executionStatus: orderResolutionExecution,
          resultSummary: orderResolutionSummary.trim(),
          memberMessage: orderResolutionMemberMessage.trim(),
          internalNote: orderResolutionInternalNote.trim() || undefined,
        },
      });
      await loadComplaintDetail(selectedComplaint.id);
      await loadComplaints();
      setOrderResolutionOutcome("");
      setOrderResolutionSummary("");
      setOrderResolutionMemberMessage("");
      setOrderResolutionInternalNote("");
      setStatusSuccess(orderResolutionExecution === "COMPLETED" ? "Đã lưu kết quả và hoàn tất phiếu hỗ trợ." : "Đã lưu kết quả tạm thời. Phiếu tiếp tục ở trạng thái đang xử lý.");
    } catch (err) {
      setOrderResolutionError(err instanceof Error ? err.message : "Không thể lưu kết quả xử lý.");
    } finally { setOrderResolutionSaving(false); }
  }

  async function handleCloseConversation() {
    if (!selectedComplaint || isComplaintClosed || statusLoading) return;
    if (selectedComplaint.category === "WALLET" && walletAdjustmentStatus === "PENDING") {
      setStatusError("Phiếu điều chỉnh ví vẫn đang chờ xác nhận. Hãy xác nhận hoặc đợi phiếu hết hạn trước khi kết thúc khiếu nại.");
      return;
    }
    if (selectedComplaint.category === "WITHDRAWAL" && ["PENDING", "APPROVED"].includes(withdrawalActionStatus)) {
      setStatusError("Lệnh rút tiền vẫn đang xử lý. Hãy hoàn tất chi trả hoặc từ chối lệnh trước khi kết thúc khiếu nại.");
      return;
    }
    if (selectedComplaint.category === "COMMISSION" && ["PENDING", "APPROVED"].includes(commissionActionStatus)) {
      setStatusError("Hoa hồng vẫn đang chờ duyệt hoặc thanh toán. Hãy hoàn tất thao tác hoa hồng trước khi kết thúc khiếu nại.");
      return;
    }
    if (!selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) {
      setStatusError("Chỉ Admin đang phụ trách mới có thể kết thúc phiếu.");
      return;
    }

    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setStatusError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      return;
    }

    setStatusLoading(true);
    setStatusError("");
    setStatusSuccess("");

    try {
      await updateAdminComplaintStatus(accessToken, selectedComplaint.id, {
        status: "RESOLVED",
        resolutionReason: "Cuộc trò chuyện đã được Admin kết thúc.",
      });
      await loadComplaintDetail(selectedComplaint.id);
      await loadComplaints();
      setStatusSuccess("Đã kết thúc phiếu hỗ trợ.");
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : "Không thể kết thúc phiếu hỗ trợ.",
      );
    } finally {
      setStatusLoading(false);
    }
  }

  async function handleDownloadAttachment(
    attachmentId: string,
    originalName: string,
  ) {
    const accessToken = getAccessToken("ADMIN");

    if (!accessToken) {
      setMessageError("Phiên đăng nhập không hợp lệ.");
      return;
    }

    try {
      setMessageError("");

      const blob = await downloadAdminComplaintAttachment(
        accessToken,
        attachmentId,
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);
    } catch (err) {
      setMessageError(
        err instanceof Error
          ? err.message
          : "Không thể tải tệp đính kèm.",
      );
    }
  }

  async function handleSendMessage() {
    const content = messageContent.trim();

    if (!selectedComplaintId || !selectedComplaint) {
      setMessageError("Vui lòng chọn một phiếu khiếu nại.");
      return;
    }

    if (
      selectedComplaint.status === "RESOLVED" ||
      selectedComplaint.status === "REJECTED"
    ) {
      setMessageError("Phiếu đã đóng, không thể gửi tin nhắn mới.");
      return;
    }

    if (!content && !selectedAttachment) {
      setMessageError("Vui lòng nhập nội dung hoặc chọn tệp đính kèm.");
      return;
    }

    if (selectedAttachment && messageType === "INTERNAL_NOTE") {
      setMessageError(
        "Không thể đính kèm tệp trong ghi chú nội bộ. Hãy chuyển sang trả lời thành viên.",
      );
      return;
    }

    const accessToken = getAccessToken("ADMIN");

    if (!accessToken) {
      setMessageError("Phiên đăng nhập không hợp lệ.");
      return;
    }

    try {
      setSendingMessage(true);
      setMessageError("");

      if (selectedAttachment) {
        await sendAdminComplaintMessageWithAttachment(
          accessToken,
          selectedComplaintId,
          content,
          selectedAttachment,
        );
      } else {
        await sendAdminComplaintMessage(
          accessToken,
          selectedComplaintId,
          {
            content,
            messageType,
          },
        );
      }

      setMessageContent("");
      setSelectedAttachment(null);

      if (attachmentInputRef.current) {
        attachmentInputRef.current.value = "";
      }

      await loadComplaintDetail(selectedComplaintId);
      await loadComplaints();
    } catch (err) {
      setMessageError(
        err instanceof Error
          ? err.message
          : "Không thể gửi tin nhắn. Vui lòng thử lại.",
      );
    } finally {
      setSendingMessage(false);
    }
  }

  async function handleRecallMessage(messageId: string) {
    if (!selectedComplaintId || !selectedComplaint) {
      return;
    }

    if (
      selectedComplaint.status === "RESOLVED" ||
      selectedComplaint.status === "REJECTED"
    ) {
      setRecallError({
        messageId,
        text: "Phiếu đã đóng, không thể thu hồi tin nhắn.",
      });
      return;
    }

    const accessToken = getAccessToken("ADMIN");

    if (!accessToken) {
      setRecallError({
        messageId,
        text: "Phiên đăng nhập không hợp lệ.",
      });
      return;
    }

    if (
      !window.confirm(
        "Bạn có chắc chắn muốn thu hồi tin nhắn này? Tin nhắn sẽ bị ẩn khỏi cuộc hội thoại.",
      )
    ) {
      return;
    }

    try {
      setRecallingMessageId(messageId);
      setRecallError(null);

      await recallAdminComplaintMessage(
        accessToken,
        selectedComplaintId,
        messageId,
      );

      await loadComplaintDetail(selectedComplaintId);
      await loadComplaints();
    } catch (err) {
      setRecallError({
        messageId,
        text:
          err instanceof Error
            ? err.message
            : "Không thể thu hồi tin nhắn. Vui lòng thử lại.",
      });
    } finally {
      setRecallingMessageId(null);
    }
  }

  useEffect(() => {
    void loadActiveAdmins();
  }, []);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadComplaints(searchTerm);
    }, 350);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [searchTerm]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadComplaints(searchTerm);
      }
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [searchTerm]);


  useEffect(() => {
    setWalletAdjustmentDirection("CREDIT");
    setWalletAdjustmentAmount("");
    setWalletAdjustmentReason("MEMBER_COMPLAINT");
    setWalletAdjustmentNote("");
    setWalletAdjustmentTicketCode("");
    setWalletAdjustmentStatus("");
    setWalletAdjustmentPassword("");
    setWalletAdjustmentError("");
    setCommissionActionStatus("");
    setCommissionActionError("");
    setWithdrawalActionStatus("");
    setWithdrawalActionError("");
    setWithdrawalRejectNote("");
  }, [selectedComplaintId]);

  useEffect(() => {
    if (!selectedComplaintId) {
      return;
    }

    let cancelled = false;
    let refreshing = false;

    const refreshConversation = async () => {
      if (
        cancelled ||
        refreshing ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      const accessToken = getAccessToken("ADMIN");

      if (!accessToken) {
        return;
      }

      refreshing = true;

      try {
        const latest = await getAdminComplaintById(
          accessToken,
          selectedComplaintId,
        );

        if (!cancelled) {
          setSelectedComplaint((current) => {
            if (current?.id !== latest.id) {
              return current;
            }

            return latest;
          });
        }
      } catch {
        // Bỏ qua lỗi polling tạm thời.
        // Không làm gián đoạn thao tác đang thực hiện.
      } finally {
        refreshing = false;
      }
    };

    const timerId = window.setInterval(() => {
      void refreshConversation();
    }, 3000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refreshConversation();
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    return () => {
      cancelled = true;
      window.clearInterval(timerId);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [selectedComplaintId]);


  const page =
    pageConfig[currentPath as keyof typeof pageConfig] ??
    pageConfig["/admin/member-support"];

  const categoryScopedComplaints = complaints.filter((complaint) => {
    if (currentPath === "/admin/member-support/payments") {
      return ["PAYMENT", "WALLET", "WITHDRAWAL"].includes(
        complaint.category,
      );
    }

    if (currentPath === "/admin/member-support/returns") {
      return complaint.category === "RETURN";
    }

    if (currentPath === "/admin/member-support/feedback") {
      return complaint.category === "FEEDBACK";
    }

    return true;
  });

  const filteredComplaints = categoryScopedComplaints.filter((complaint) => {
    if (statusFilter === "OPEN") {
      return (
        complaint.status === "PENDING" ||
        complaint.status === "IN_PROGRESS"
      );
    }

    return true;
  });

  const totalLoaded = categoryScopedComplaints.length;
  const overdueCount = categoryScopedComplaints.filter(isComplaintResponseOverdue).length;

  const pendingCount = categoryScopedComplaints.filter(
    (complaint) => complaint.status === "PENDING",
  ).length;

  const inProgressCount = categoryScopedComplaints.filter(
    (complaint) => complaint.status === "IN_PROGRESS",
  ).length;

  const resolvedCount = categoryScopedComplaints.filter(
    (complaint) => complaint.status === "RESOLVED",
  ).length;

  const isComplaintClosed =
    selectedComplaint?.status === "RESOLVED" ||
    selectedComplaint?.status === "REJECTED";
  const conversationMessages = selectedComplaint?.messages ?? [];
  const recentMessageCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recentWindowMessages = conversationMessages.filter(
    (message) => new Date(message.createdAt).getTime() >= recentMessageCutoff,
  );
  const recentMessages = recentWindowMessages.slice(-20);
  const recentMessageIds = new Set(recentMessages.map((message) => message.id));
  const olderMessages = conversationMessages.filter(
    (message) => !recentMessageIds.has(message.id),
  );
  const displayedMessages = isComplaintClosed
    ? (showClosedHistory ? conversationMessages : [])
    : (showEarlierMessages ? conversationMessages : recentMessages);

  return (
    <div className="admin-page admin-support-page">
      <div className="admin-page-header admin-support-page-header">
        <div>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
        </div>

        <div className="admin-support-header-note">
          <span className="admin-support-live-dot" />
          Trung tâm hỗ trợ
        </div>
      </div>

      {overdueCount > 0 && (
        <div className="admin-support-overdue-banner" role="status">
          <strong>{overdueCount} phiếu quá hạn phản hồi</strong>
          <span>Đã quá 24 giờ mà chưa có phản hồi công khai từ Admin được phân công.</span>
        </div>
      )}

      <div className="admin-support-stats">
        <div className="admin-support-stat">
          <div className="admin-support-stat-icon blue">▤</div>
          <div>
            <span>Tổng hội thoại đã tải</span>
            <strong>{totalLoaded}</strong>
            <small>Tối đa 50 phiếu trong kết quả hiện tại</small>
          </div>
        </div>

        <div className="admin-support-stat">
          <div className="admin-support-stat-icon orange">◷</div>
          <div>
            <span>Chờ xử lý</span>
            <strong>{pendingCount}</strong>
            <small>Trạng thái PENDING</small>
          </div>
        </div>

        <div className="admin-support-stat">
          <div className="admin-support-stat-icon purple">☷</div>
          <div>
            <span>Đang xử lý</span>
            <strong>{inProgressCount}</strong>
            <small>Trạng thái IN_PROGRESS</small>
          </div>
        </div>

        <div className="admin-support-stat">
          <div className="admin-support-stat-icon green">✓</div>
          <div>
            <span>Đã giải quyết</span>
            <strong>{resolvedCount}</strong>
            <small>Trạng thái RESOLVED</small>
          </div>
        </div>
      </div>

      <div className="admin-support-workspace">
        <aside className="admin-support-inbox">
          <div className="admin-support-inbox-header">
            <div>
              <h2>Hội thoại</h2>
              <span>
                {totalLoaded} phiếu trong kết quả đã tải
              </span>
            </div>
          </div>

          <div className="admin-support-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Tìm tên, mã phiếu..."
              aria-label="Tìm hội thoại"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
              }}
            />
          </div>

          <div className="admin-support-filter-row">
            <button
              type="button"
              className={statusFilter === "ALL" ? "active" : ""}
              onClick={() => setStatusFilter("ALL")}
            >
              Tất cả ({totalLoaded})
            </button>

            <button
              type="button"
              className={statusFilter === "OPEN" ? "active" : ""}
              onClick={() => setStatusFilter("OPEN")}
            >
              Đang mở ({pendingCount + inProgressCount})
            </button>
          </div>

          <div className="admin-support-conversation-list">
            {loading ? (
              <div className="admin-support-inbox-footer">
                Đang tải danh sách khiếu nại...
              </div>
            ) : error ? (
              <div className="admin-support-inbox-footer">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => void loadComplaints(searchTerm)}
                >
                  Thử tải lại
                </button>
              </div>
            ) : filteredComplaints.length === 0 ? (
              <div className="admin-support-inbox-footer">
                {statusFilter === "OPEN"
                  ? "Không có khiếu nại đang mở."
                  : "Không tìm thấy khiếu nại nào."}
              </div>
            ) : (
              filteredComplaints.map((complaint) => (
                <button
                  type="button"
                  key={complaint.id}
                  className={`admin-support-conversation ${complaint.id === selectedComplaintId ? "selected" : ""
                    }`}
                  onClick={() => void loadComplaintDetail(complaint.id)}
                >
                  <div className="admin-support-avatar">
                    {complaint.ticketCode.slice(-2)}
                  </div>

                  <div className="admin-support-conversation-content">
                    <div className="admin-support-conversation-top">
                      <strong>{complaint.ticketCode}</strong>
                      <span>
                        {formatComplaintTime(complaint.updatedAt)}
                      </span>
                    </div>

                    <div className="admin-support-conversation-subject">
                      {complaint.subject}
                    </div>

                    <div className="admin-support-conversation-preview">
                      {complaint._count.messages} tin nhắn · Mã thành viên:{" "}
                      {complaint.accountId}
                    </div>

                    <div className="admin-support-conversation-bottom">
                      <span
                        className={`admin-support-tag ${getComplaintCategoryClass(
                          complaint.category,
                        )}`}
                      >
                        {getComplaintCategoryLabel(complaint.category)}
                      </span>

                      <span
                        className={`admin-support-status ${getComplaintStatusClass(
                          complaint.status,
                        )}`}
                      >
                        {getComplaintStatusLabel(complaint.status)}
                      </span>
                      {isComplaintResponseOverdue(complaint) && (
                        <span className="admin-support-status open">Quá hạn 24h</span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="admin-support-inbox-footer">
            {loading
              ? "Đang tải dữ liệu..."
              : `Đang hiển thị ${filteredComplaints.length} phiếu`}
          </div>
        </aside>

        <section className="admin-support-chat">
          <div className="admin-support-chat-header">
            <div className="admin-support-chat-person">
              <div className="admin-support-avatar large">
                {selectedComplaint
                  ? selectedComplaint.ticketCode.slice(-2)
                  : "KH"}
              </div>

              <div>
                <h2>
                  {selectedComplaint
                    ? selectedComplaint.ticketCode
                    : "Chưa chọn khiếu nại"}
                </h2>

                <div className="admin-support-chat-subtitle">
                  <span>
                    {selectedComplaint
                      ? `Mã thành viên: ${selectedComplaint.accountId}`
                      : "Chọn phiếu từ danh sách"}
                  </span>

                  {selectedComplaint && (
                    <>
                      <span className="admin-support-separator">•</span>
                      <span>
                        Tạo lúc{" "}
                        {formatComplaintTime(selectedComplaint.createdAt)}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="admin-support-chat-actions">
              {selectedComplaint && (
                <span
                  className={`admin-support-status ${getComplaintStatusClass(
                    selectedComplaint.status,
                  )}`}
                >
                  {getComplaintStatusLabel(selectedComplaint.status)}
                </span>
              )}
            </div>
          </div>

          <div className="admin-support-chat-topic">
            <div>
              <span>CHỦ ĐỀ HỖ TRỢ</span>
              <strong>
                {selectedComplaint
                  ? selectedComplaint.subject
                  : "Chưa có chủ đề"}
              </strong>
            </div>

            {selectedComplaint && (
              <span
                className={`admin-support-tag ${getComplaintCategoryClass(
                  selectedComplaint.category,
                )}`}
              >
                {getComplaintCategoryLabel(selectedComplaint.category)}
              </span>
            )}
          </div>

          {selectedComplaint && !isComplaintClosed && (
            <section className="admin-support-processing-launch">
              <div>
                <span>HỒ SƠ NGHIỆP VỤ</span>
                <strong>Kiểm tra và xử lý phiếu</strong>
                <small>Mở bảng xử lý chuyên biệt mà không rời khỏi cuộc trò chuyện.</small>
              </div>
              <button type="button" onClick={() => setShowProcessingModal(true)}>
                Mở phân hệ xử lý <span aria-hidden="true">↗</span>
              </button>
            </section>
          )}

          {selectedComplaint && (
            <div className="admin-support-assignment">
              <div className="admin-support-assignment-header">
                <strong>Người phụ trách</strong>
                <span>
                  {selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)
                    ? "Bạn đang tiếp nhận phiếu"
                    : selectedComplaint.assignments.length > 0
                      ? "Đang có Admin khác xử lý"
                      : "Chưa có người tiếp nhận"}
                </span>
              </div>

              <div className="admin-support-assignment-list">
                <div>
                  <span>{selectedComplaint.assignments.some((item) => item.adminId === currentAdminId) ? "Bạn đang là người phụ trách" : selectedComplaint.assignments.length > 0 ? "Phiếu đang được Admin khác tiếp nhận" : "Phiếu chưa có người tiếp nhận"}</span>
                  <span className="admin-support-assignment-actions">
                    {selectedComplaint.assignments.some((item) => item.adminId === currentAdminId) && !isComplaintClosed && (
                      <button type="button" onClick={() => void handleUnassignAdmin()} disabled={assignmentLoading}>Ngừng tiếp nhận</button>
                    )}
                  </span>
                </div>
              </div>

              {!isComplaintClosed &&
                (selectedComplaint.assignments.length === 0 || canRejoinSelectedComplaint || selectedComplaint.assignments.some((item) => item.adminId === currentAdminId)) && (
                  <div className="admin-support-assignment-controls">
                    <select
                      value={selectedAdminId}
                      onChange={(event) => {
                        setSelectedAdminId(event.target.value);
                        setAssignmentError("");
                        setAssignmentSuccess("");
                      }}
                      disabled={assignmentLoading}
                    >
                      <option value="">{selectedComplaint.assignments.some((item) => item.adminId === currentAdminId) ? "Chọn Admin nhận bàn giao" : "Chọn Admin tiếp nhận"}</option>
                      {activeAdmins
                        .filter((admin) => {
                          const id = String(admin.id);
                          if (selectedComplaint.assignments.length === 0 || canRejoinSelectedComplaint) return id === currentAdminId;
                          return !selectedComplaint.assignments.some((item) => item.adminId === id) && id !== currentAdminId;
                        })
                        .map((admin) => <option key={admin.id} value={String(admin.id)}>{admin.username} — {admin.email}</option>)}
                    </select>
                    {selectedComplaint.assignments.some((item) => item.adminId === currentAdminId) ? (
                      <button
                        type="button"
                        className="admin-support-transfer-button"
                        onClick={() => void handleTransferAdmin()}
                        disabled={assignmentLoading || !selectedAdminId}
                      >
                        {assignmentLoading ? "Đang bàn giao..." : "Bàn giao Admin khác"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleAssignAdmin()}
                        disabled={assignmentLoading || !selectedAdminId}
                      >
                        {assignmentLoading ? "Đang xử lý..." : canRejoinSelectedComplaint ? "Tham gia lại" : "Nhận phụ trách"}
                      </button>
                    )}
                  </div>
                )}

              {assignmentError && (
                <p className="admin-support-assignment-error">
                  {assignmentError}
                </p>
              )}

              {assignmentSuccess && (
                <p className="admin-support-assignment-success">
                  {assignmentSuccess}
                </p>
              )}
            </div>
          )}

          <div className="admin-support-messages">
            {detailLoading ? (
              <div className="admin-support-system-message">
                <span>◷</span>
                Đang tải lịch sử trao đổi...
              </div>
            ) : detailError ? (
              <div className="admin-support-system-message">
                <span>!</span>
                {detailError}
                <button
                  type="button"
                  onClick={() => {
                    if (selectedComplaintId) {
                      void loadComplaintDetail(selectedComplaintId);
                    }
                  }}
                >
                  Thử tải lại
                </button>
              </div>
            ) : !selectedComplaint ? (
              <div className="admin-support-system-message">
                <span>✦</span>
                Chọn một phiếu khiếu nại để xem lịch sử trao đổi.
              </div>
            ) : selectedComplaint.messages.length === 0 ? (
              <div className="admin-support-system-message">
                <span>✦</span>
                Phiếu này chưa có tin nhắn.
              </div>
            ) : (
              <>
                {isComplaintClosed && !showClosedHistory ? (
                  <button
                    type="button"
                    className="admin-support-history-toggle is-completed"
                    onClick={() => setShowClosedHistory(true)}
                  >
                    <span className="admin-support-history-icon">✓</span>
                    <span>
                      <strong>{selectedComplaint.status === "RESOLVED" ? "Phiếu đã hoàn thành" : "Phiếu đã đóng"}</strong>
                      <small>{conversationMessages.length} tin nhắn được lưu riêng trong hồ sơ {selectedComplaint.ticketCode}. Nhấn để xem lại.</small>
                    </span>
                    <span aria-hidden="true">＋</span>
                  </button>
                ) : (
                  <>
                    {!isComplaintClosed && olderMessages.length > 0 && !showEarlierMessages && (
                      <button
                        type="button"
                        className="admin-support-history-toggle"
                        onClick={() => setShowEarlierMessages(true)}
                      >
                        <span className="admin-support-history-icon">↟</span>
                        <span>
                          <strong>Xem {olderMessages.length} tin nhắn cũ</strong>
                          <small>Lịch sử trước 30 ngày hoặc phần trao đổi cũ đã được thu gọn.</small>
                        </span>
                        <span aria-hidden="true">＋</span>
                      </button>
                    )}

                    {isComplaintClosed && showClosedHistory && (
                      <button
                        type="button"
                        className="admin-support-history-collapse"
                        onClick={() => setShowClosedHistory(false)}
                      >
                        Thu gọn lịch sử phiếu
                      </button>
                    )}

                    <div className="admin-support-date-divider">
                      <span>
                        {new Date(
                          selectedComplaint.createdAt,
                        ).toLocaleDateString("vi-VN")}
                      </span>
                    </div>

                    {displayedMessages.map((message) => {
                  const isInternalNote =
                    message.messageType === "INTERNAL_NOTE";
                  const isAdmin = message.senderType === "ADMIN";

                  const currentAdminId = getAdminIdFromAccessToken(
                    getAccessToken("ADMIN"),
                  );

                  const messageAge = Date.now() - new Date(message.createdAt).getTime();

                  const canRecallMessage =
                    !isInternalNote &&
                    message.messageType === "MESSAGE" &&
                    isAdmin &&
                    currentAdminId !== null &&
                    message.senderAdminId === currentAdminId &&
                    messageAge >= 0 &&
                    messageAge <= 5 * 60 * 1000 &&
                    selectedComplaint.status !== "RESOLVED" &&
                    selectedComplaint.status !== "REJECTED";

                  if (isInternalNote) {
                    return (
                      <div
                        className="admin-support-message internal-note"
                        key={message.id}
                      >
                        <div className="admin-support-message-avatar">
                          AD
                        </div>

                        <div className="admin-support-message-body">
                          <div className="admin-support-message-meta">
                            <strong>
                              Admin #{message.senderAdminId ?? ""}
                            </strong>
                            <span>
                              {new Date(message.createdAt).toLocaleTimeString(
                                "vi-VN",
                                {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )}
                            </span>
                          </div>

                          <div className="admin-support-bubble">
                            {message.content}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      className={`admin-support-message ${isAdmin ? "admin" : "customer"
                        }`}
                      key={message.id}
                    >
                      <div className="admin-support-message-avatar">
                        {isAdmin
                          ? "AD"
                          : selectedComplaint.ticketCode.slice(-2) || "KH"}
                      </div>

                      <div className="admin-support-message-body">
                        <div className="admin-support-message-meta">
                          <strong>
                            {isAdmin
                              ? `Admin #${message.senderAdminId ?? ""}`
                              : `Thành viên #${message.senderAccountId ??
                              selectedComplaint.accountId
                              }`}
                          </strong>
                          <span>
                            {new Date(message.createdAt).toLocaleTimeString(
                              "vi-VN",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </span>
                        </div>

                        <div className="admin-support-bubble">
                          {message.content === ORDER_CONFIRMATION_MESSAGE
                            ? "Đã gửi thẻ xác nhận thông tin đơn hàng cho thành viên."
                            : message.content}
                        </div>

                        {canRecallMessage && (
                          <div className="admin-support-message-actions">
                            <button
                              type="button"
                              onClick={() => void handleRecallMessage(message.id)}
                              disabled={recallingMessageId !== null}
                            >
                              {recallingMessageId === message.id
                                ? "Đang thu hồi..."
                                : "Thu hồi tin nhắn"}
                            </button>

                            {recallError?.messageId === message.id && (
                              <p role="alert" className="admin-support-error">
                                {recallError.text}
                              </p>
                            )}
                          </div>
                        )}

                        {message.attachments.map((attachment) => (
                          <div
                            className="admin-support-attachment"
                            key={attachment.id}
                          >
                            <div className="admin-support-file-icon">
                              {attachment.originalName
                                .split(".")
                                .pop()
                                ?.slice(0, 4)
                                .toUpperCase() ?? "FILE"}
                            </div>

                            <div>
                              <strong>{attachment.originalName}</strong>
                              <span>
                                {(
                                  attachment.sizeBytes / 1024
                                ).toLocaleString("vi-VN", {
                                  maximumFractionDigits: 1,
                                })}{" "}
                                KB
                              </span>
                            </div>

                            <button
                              type="button"
                              className="admin-support-file-action"
                              aria-label={`Tải tệp ${attachment.originalName}`}
                              title="Tải tệp xuống"
                              onClick={() =>
                                void handleDownloadAttachment(
                                  attachment.id,
                                  attachment.originalName,
                                )
                              }
                            >
                              ↓
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}

                    {!isComplaintClosed && showEarlierMessages && olderMessages.length > 0 && (
                      <button
                        type="button"
                        className="admin-support-history-collapse"
                        onClick={() => setShowEarlierMessages(false)}
                      >
                        Thu gọn tin nhắn cũ
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </div>

          {selectedComplaint && selectedComplaint.assignments.some((assignment) => assignment.adminId === currentAdminId) ? (
          <div className="admin-support-composer">
            <div className="admin-support-composer-toolbar">
              <span>
                {messageType === "INTERNAL_NOTE"
                  ? "Ghi chú nội bộ"
                  : "Trả lời thành viên"}
              </span>

              <span className="admin-support-composer-hint">
                {messageType === "INTERNAL_NOTE"
                  ? "Chỉ Admin nhìn thấy ghi chú này"
                  : "Phản hồi sẽ hiển thị với người gửi"}
              </span>
            </div>

            {messageError && (
              <p role="alert" className="admin-support-error">
                {messageError}
              </p>
            )}

            {selectedComplaint?.category === "ORDER" &&
              ["Vấn đề khi nhận hàng", "Sai sót thông tin đơn hàng"].includes(selectedComplaint.subject) &&
              messageType === "MESSAGE" && (
                <div className="admin-support-order-quick-replies">
                  <span>{selectedComplaint.subject === "Vấn đề khi nhận hàng" ? "XÁC MINH SỰ CỐ GIAO NHẬN" : "ĐỐI CHIẾU THÔNG TIN ĐƠN"}</span>
                  <div>
                    {selectedComplaint.subject === "Vấn đề khi nhận hàng" ? (
                      <>
                        <button type="button" onClick={() => setMessageContent("Chúng tôi đã tiếp nhận phản ánh về tình trạng nhận hàng và đang kiểm tra lịch sử giao nhận với đơn vị vận chuyển. Chúng tôi sẽ cập nhật kết quả xác minh tại đây.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>Đang xác minh giao nhận</button>
                        <button type="button" onClick={() => setMessageContent("Chúng tôi đang liên hệ nhân viên giao hàng/đơn vị vận chuyển để xác minh việc bàn giao kiện hàng. Bạn vui lòng giữ lại bao bì và sản phẩm hiện có (nếu có) để thuận tiện đối chiếu.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>Liên hệ đơn vị vận chuyển</button>
                        <button type="button" onClick={() => setMessageContent("Chúng tôi đã ghi nhận thông tin và đang phối hợp kiểm tra phương án xử lý phù hợp. Bộ phận hỗ trợ sẽ phản hồi ngay khi có kết quả.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>Đang tìm phương án xử lý</button>
                        <button type="button" onClick={() => setMessageContent("Để xác minh nhanh hơn, bạn vui lòng bổ sung hình ảnh kiện hàng, nhãn vận đơn hoặc sản phẩm đã nhận (nếu có). Vui lòng che thông tin cá nhân không liên quan.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>Yêu cầu bổ sung hình ảnh</button>
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => setMessageContent("Chúng tôi đã tiếp nhận yêu cầu và đang đối chiếu thông tin bạn cung cấp với dữ liệu đơn hàng. Vui lòng chờ kết quả xác minh.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>Đang đối chiếu thông tin</button>
                        <button type="button" onClick={() => setMessageContent("Thông tin đơn hàng đã được kiểm tra. Chúng tôi sẽ hướng dẫn bạn các bước tiếp theo sau khi hoàn tất đối chiếu.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>Đã kiểm tra, cần hướng dẫn</button>
                        <button type="button" onClick={() => setMessageContent("Để xác minh yêu cầu điều chỉnh, bạn vui lòng cung cấp thông tin chính xác cần cập nhật. Không gửi mật khẩu, mã OTP hoặc thông tin thanh toán nhạy cảm.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>Yêu cầu xác nhận lại</button>
                      </>
                    )}
                  </div>
                  <small>Mẫu chỉ được đưa vào khung soạn thảo. Admin cần xác minh dữ liệu và chỉnh sửa nội dung trước khi gửi.</small>
                </div>
              )}

            {selectedComplaint?.category === "ORDER" &&
              selectedComplaint.subject === "Theo dõi tiến trình đơn hàng" &&
              messageType === "MESSAGE" && (
                <div className="admin-support-order-quick-replies">
                  <span>PHẢN HỒI ĐƠN HÀNG</span>
                  <div>
                    <button type="button" onClick={() => setMessageContent(ORDER_CONFIRMATION_MESSAGE)} disabled={sendingMessage || Boolean(isComplaintClosed)}>
                      Gửi thông tin để khách xác nhận
                    </button>
                    <button type="button" onClick={() => setMessageContent("Chúng tôi đang liên hệ đơn vị vận chuyển để xác minh lại thông tin giao nhận. Ngay khi có phản hồi, chúng tôi sẽ cập nhật cho bạn tại cuộc hội thoại này.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>
                      Đang liên hệ giao hàng
                    </button>
                    <button type="button" onClick={() => setMessageContent("Chúng tôi đang kiểm tra lại lịch sử vận chuyển và thông tin bàn giao đơn hàng. Bạn vui lòng chờ chúng tôi xác minh thêm.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>
                      Đang xác minh đơn hàng
                    </button>
                    <button type="button" onClick={() => setMessageContent("Theo cập nhật mới nhất từ đơn vị vận chuyển, đơn hàng dự kiến sẽ được giao vào [thời gian dự kiến]. Bạn vui lòng theo dõi điện thoại để nhận thông tin từ nhân viên giao hàng.")} disabled={sendingMessage || Boolean(isComplaintClosed)}>
                      Dự kiến sắp giao
                    </button>
                  </div>
                  <small>Chọn mẫu để đưa vào khung soạn thảo; Admin cần kiểm tra và chỉnh sửa thông tin thực tế trước khi gửi.</small>
                </div>
              )}

            <textarea
              placeholder={
                messageType === "INTERNAL_NOTE"
                  ? "Nhập ghi chú nội bộ..."
                  : "Nhập tin nhắn phản hồi..."
              }
              rows={3}
              aria-label={
                messageType === "INTERNAL_NOTE"
                  ? "Nội dung ghi chú nội bộ"
                  : "Nội dung phản hồi"
              }
              value={messageContent}
              onChange={(event) =>
                setMessageContent(event.target.value)
              }
              disabled={
                !selectedComplaint ||
                detailLoading ||
                sendingMessage ||
                Boolean(isComplaintClosed)
              }
            />

            <div className="admin-support-composer-footer">
              <div className="admin-support-composer-tools">
                <input
                  ref={attachmentInputRef}
                  type="file"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setSelectedAttachment(file);
                    setMessageError("");
                  }}
                />

                <button
                  type="button"
                  aria-label="Đính kèm tệp"
                  onClick={() => attachmentInputRef.current?.click()}
                  disabled={
                    !selectedComplaint ||
                    detailLoading ||
                    sendingMessage ||
                    Boolean(isComplaintClosed) ||
                    messageType === "INTERNAL_NOTE"
                  }
                  title={
                    messageType === "INTERNAL_NOTE"
                      ? "Chuyển sang trả lời thành viên để đính kèm tệp"
                      : "Chọn tệp đính kèm"
                  }
                >
                  ⊕ <span>Đính kèm</span>
                </button>

                {selectedAttachment && (
                  <div className="admin-support-selected-file">
                    <span title={selectedAttachment.name}>
                      {selectedAttachment.name}
                    </span>

                    <button
                      type="button"
                      aria-label="Bỏ tệp đính kèm"
                      onClick={() => {
                        setSelectedAttachment(null);

                        if (attachmentInputRef.current) {
                          attachmentInputRef.current.value = "";
                        }
                      }}
                      disabled={sendingMessage}
                    >
                      ×
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  aria-label="Ghi chú nội bộ"
                  aria-pressed={messageType === "INTERNAL_NOTE"}
                  onClick={() => {
                    setMessageType((current) =>
                      current === "INTERNAL_NOTE"
                        ? "MESSAGE"
                        : "INTERNAL_NOTE",
                    );
                    setMessageError("");
                  }}
                  disabled={
                    !selectedComplaint ||
                    detailLoading ||
                    sendingMessage ||
                    Boolean(isComplaintClosed)
                  }
                >
                  ▤{" "}
                  <span>
                    {messageType === "INTERNAL_NOTE"
                      ? "Chuyển sang trả lời"
                      : "Ghi chú nội bộ"}
                  </span>
                </button>
              </div>

              <button
                type="button"
                className="admin-support-send-button"
                onClick={() => void handleSendMessage()}
                disabled={
                  !selectedComplaint ||
                  detailLoading ||
                  sendingMessage ||
                  !messageContent.trim() ||
                  Boolean(isComplaintClosed)
                }
              >
                {sendingMessage ? "Đang gửi..." : "Gửi phản hồi"}
                {!sendingMessage && <span> ➤</span>}
              </button>
            </div>
          </div>
          ) : selectedComplaint ? (
            <div className="admin-support-composer-locked">
              Bạn đã rời cuộc hội thoại này. Phiếu vẫn được lưu trong hệ thống. Chọn “Tham gia lại” ở phần Người phụ trách để tiếp tục hỗ trợ.
            </div>
          ) : null}
        </section>

        <aside className="admin-support-details">
          <div className="admin-support-details-header">
            <h2>Thông tin xử lý</h2>
          </div>

          <div className="admin-support-profile">
            <div className="admin-support-avatar profile">
              {selectedComplaint
                ? selectedComplaint.ticketCode.slice(-2)
                : "KH"}
            </div>

            <h3>
              {selectedComplaint
                ? `Thành viên #${selectedComplaint.accountId}`
                : "Chưa chọn thành viên"}
            </h3>

            <span>Người gửi khiếu nại</span>
          </div>

          {selectedComplaint?.category === "ORDER" && selectedComplaint.details?.orderNumber && (
            <section className="admin-support-sidebar-order">
              <div className="admin-support-sidebar-order-heading">
                <span>ĐƠN HÀNG LIÊN QUAN</span>
                <strong>{selectedComplaint.details.orderNumber}</strong>
              </div>
              <div className="admin-support-sidebar-order-status">
                {selectedComplaint.details.referenceStatus ?? selectedComplaint.details.orderStatusCode ?? "Đang cập nhật"}
              </div>
              {selectedComplaint.details.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now() && <div className="admin-support-order-review-lock" role="status"><strong>🔒 Đang khóa duyệt hoa hồng</strong><span>Dự kiến mở khóa: {formatComplaintTime(selectedComplaint.details.commissionReviewUntil)}</span><small>Không thể thay đổi trạng thái đơn hoặc xử lý trả hàng trong thời gian này.</small></div>}
              {selectedComplaint.details.orderItemsSummary && <p>{selectedComplaint.details.orderItemsSummary}</p>}
              <div className="admin-support-sidebar-order-row">
                <span>Giá trị</span>
                <strong>{selectedComplaint.details.amount ? `${Number(selectedComplaint.details.amount).toLocaleString("vi-VN")} VNĐ` : "—"}</strong>
              </div>
              {selectedComplaint.details.orderShippedAt && (
                <div className="admin-support-sidebar-order-row">
                  <span>Bàn giao vận chuyển</span>
                  <strong>{formatComplaintTime(selectedComplaint.details.orderShippedAt)}</strong>
                </div>
              )}
              {selectedComplaint.details.orderDeliveredAt && (
                <div className="admin-support-sidebar-order-row">
                  <span>Ghi nhận đã giao</span>
                  <strong>{formatComplaintTime(selectedComplaint.details.orderDeliveredAt)}</strong>
                </div>
              )}
            </section>
          )}

          <div className="admin-support-close-conversation">
            {selectedComplaint && !isComplaintClosed ? (
              selectedComplaint.assignments.some((item) => item.adminId === currentAdminId) ? (
                <button
                  type="button"
                  onClick={() => void handleCloseConversation()}
                  disabled={statusLoading || detailLoading}
                >
                  {statusLoading ? "Đang kết thúc..." : "Kết thúc cuộc trò chuyện"}
                </button>
              ) : (
                <p>Chỉ Admin đang phụ trách mới có thể kết thúc phiếu. Hãy tiếp nhận hoặc yêu cầu bàn giao trước.</p>
              )
            ) : selectedComplaint && isComplaintClosed ? (
              <div className="admin-support-conversation-closed">Phiếu đã kết thúc · {getComplaintStatusLabel(selectedComplaint.status)}</div>
            ) : null}
            {statusError && <p className="admin-support-status-feedback is-error">{statusError}</p>}
            {statusSuccess && <p className="admin-support-status-feedback is-success">{statusSuccess}</p>}
          </div>

          <div className="admin-support-detail-section admin-support-collapsible">
            <div className="admin-support-collapse-heading">
              <h3>Thông tin phiếu</h3>
              <button type="button" onClick={() => setShowTicketInfo((value) => !value)}>{showTicketInfo ? "Thu gọn" : "Mở rộng"}</button>
            </div>
            {showTicketInfo && (
              <div className="admin-support-collapsible-content">
                <div className="admin-support-info-row"><span>Mã phiếu</span><strong>{selectedComplaint?.ticketCode || "—"}</strong></div>
                <div className="admin-support-info-row"><span>Ngày tạo</span><strong>{selectedComplaint ? formatComplaintTime(selectedComplaint.createdAt) : "—"}</strong></div>
                <div className="admin-support-info-row"><span>Số tin nhắn</span><strong>{selectedComplaint?.messages.length ?? "—"}</strong></div>
                <div className="admin-support-info-row"><span>Người phụ trách</span><strong>{selectedComplaint?.assignments.some((item) => item.adminId === currentAdminId) ? "Bạn đang phụ trách" : selectedComplaint?.assignments.length ? "Đang được Admin khác tiếp nhận" : "Chưa phân công"}</strong></div>
                <div className="admin-support-info-row"><span>Phản hồi đầu tiên</span><strong>{selectedComplaint?.firstResponseAt ? formatComplaintTime(selectedComplaint.firstResponseAt) : "Chưa phản hồi"}</strong></div>
                <div className="admin-support-info-row"><span>Đóng phiếu lúc</span><strong>{selectedComplaint?.closedAt ? formatComplaintTime(selectedComplaint.closedAt) : "Chưa đóng"}</strong></div>
              </div>
            )}
          </div>

          <div className="admin-support-detail-section admin-support-collapsible">
            <div className="admin-support-collapse-heading">
              <h3>Lịch sử hoạt động</h3>
              <div>
                <button type="button" onClick={() => setShowActivityHistory((value) => !value)}>{showActivityHistory ? "Thu gọn" : "Xem lịch sử"}</button>
                <button type="button" onClick={handleExportComplaintHistory} disabled={!selectedComplaint}>Xuất .txt</button>
              </div>
            </div>
            {showActivityHistory && (
              <div className="admin-support-history-list admin-support-collapsible-content">
                {!selectedComplaint ? <p>Chọn một phiếu để xem lịch sử.</p> : selectedComplaint.histories.length === 0 ? <p>Chưa có lịch sử hoạt động.</p> : selectedComplaint.histories.map((history, index) => (
                  <div className="admin-support-info-row" key={`${history.createdAt}-${index}`}>
                    <span>{history.action}<br />{formatComplaintTime(history.createdAt)}</span>
                    <strong>{history.actorType === "ADMIN" ? `Admin #${history.actorAdminId ?? ""}` : `Thành viên #${history.actorAccountId ?? ""}`}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="admin-support-close-area">
            <p>
              Trạng thái chỉ được thay đổi sau khi thực hiện thao tác xử lý
              qua API.
            </p>
          </div>
        </aside>
      </div>
      {showProcessingModal && selectedComplaint && (
        <div className="admin-support-modal-backdrop" onMouseDown={() => setShowProcessingModal(false)}>
          <section className="admin-support-processing-modal" role="dialog" aria-modal="true" aria-labelledby="admin-support-processing-title" onMouseDown={(event) => event.stopPropagation()}>
            <header className="admin-support-processing-modal-header">
              <div>
                <span>ADMIN WORKSPACE · {selectedComplaint.ticketCode}</span>
                <h2 id="admin-support-processing-title">Phân hệ xử lý nghiệp vụ</h2>
                <p>{selectedComplaint.subject} · {getComplaintCategoryLabel(selectedComplaint.category)}</p>
              </div>
              <button type="button" className="admin-support-processing-close" onClick={() => setShowProcessingModal(false)} aria-label="Đóng bảng xử lý">×</button>
            </header>
            <div className="admin-support-processing-modal-body">
              <section className="admin-support-processing-summary">
                <div><span>THÀNH VIÊN</span><strong>#{selectedComplaint.accountId}</strong></div>
                <div><span>TRẠNG THÁI PHIẾU</span><strong>{getComplaintStatusLabel(selectedComplaint.status)}</strong></div>
                <div><span>NGÀY TẠO</span><strong>{formatComplaintTime(selectedComplaint.createdAt)}</strong></div>
              </section>
              {selectedComplaint.histories.some((history) => ["WALLET_ADJUSTMENT_CREATED", "WALLET_ADJUSTMENT_COMPLETED"].includes(history.action)) && (
                <section className="admin-support-processing-data admin-support-order-resolution-history">
                  <h3>Lịch sử điều chỉnh ví</h3>
                  {[...selectedComplaint.histories].filter((history) => ["WALLET_ADJUSTMENT_CREATED", "WALLET_ADJUSTMENT_COMPLETED"].includes(history.action)).reverse().map((history, index) => {
                    if (!history.newValue) return null;
                    try {
                      const adjustment = JSON.parse(history.newValue) as {
                        ticketCode?: string; direction?: string; amount?: string; reason?: string;
                        note?: string | null; status?: string; expiresAt?: string; balanceBefore?: string; balanceAfter?: string;
                      };
                      const completed = selectedComplaint.histories.some((entry) =>
                        entry.action === "WALLET_ADJUSTMENT_COMPLETED" &&
                        !!entry.newValue?.includes(adjustment.ticketCode ?? ""),
                      );
                      const expired = !completed && !!adjustment.expiresAt && new Date(adjustment.expiresAt).getTime() <= Date.now();
                      return (
                        <article className="admin-support-order-resolution-record" key={history.createdAt + "-" + index}>
                          <div className="admin-support-order-resolution-record-top">
                            <strong>{history.action === "WALLET_ADJUSTMENT_COMPLETED" ? "Đã thực hiện điều chỉnh ví" : "Đã tạo phiếu điều chỉnh ví"}</strong>
                            <span>{completed ? "Đã xác nhận" : expired ? "Đã hết hạn" : "Chờ xác nhận"}</span>
                          </div>
                          <p>{adjustment.direction === "CREDIT" ? "Cộng" : "Trừ"} {Number(adjustment.amount ?? 0).toLocaleString("vi-VN")} VNĐ · Mã {adjustment.ticketCode ?? "—"}</p>
                          {adjustment.balanceBefore !== undefined && adjustment.balanceAfter !== undefined && (
                            <small>Số dư: {Number(adjustment.balanceBefore).toLocaleString("vi-VN")} → {Number(adjustment.balanceAfter).toLocaleString("vi-VN")} VNĐ</small>
                          )}
                          {adjustment.note && <small>Căn cứ nội bộ: {adjustment.note}</small>}
                          <time>{formatComplaintTime(history.createdAt)}</time>
                        </article>
                      );
                    } catch { return null; }
                  })}
                </section>
              )}
              {selectedComplaint.category !== "RETURN" && selectedComplaint.histories.some((history) => ["ORDER_RESOLUTION_RECORDED", "BUSINESS_RESOLUTION_RECORDED"].includes(history.action)) && (
                <section className="admin-support-processing-data admin-support-order-resolution-history">
                  <h3>Kết quả xử lý đã ghi nhận</h3>
                  {[...selectedComplaint.histories].filter((history) => ["ORDER_RESOLUTION_RECORDED", "BUSINESS_RESOLUTION_RECORDED"].includes(history.action)).reverse().map((history, index) => {
                    const resolution = parseOrderResolution(history.newValue);
                    if (!resolution) return null;
                    return (
                      <article className="admin-support-order-resolution-record" key={history.createdAt + "-" + index}>
                        <div className="admin-support-order-resolution-record-top">
                          <strong>{resolution.outcomeLabel}</strong>
                          <span>{resolution.executionStatus === "COMPLETED" ? "Đã hoàn tất nghiệp vụ" : "Đang tiếp tục xử lý"}</span>
                        </div>
                        <p>{resolution.resultSummary}</p>
                        <small>Thông báo thành viên: {resolution.memberMessage}</small>
                        {(() => {
                          const privateHistory = selectedComplaint.histories.find((entry) => (entry.action === "ORDER_RESOLUTION_INTERNAL_NOTE" || entry.action === "BUSINESS_RESOLUTION_INTERNAL_NOTE") && entry.createdAt === history.createdAt);
                          if (!privateHistory?.newValue) return null;
                          try {
                            const privateData = JSON.parse(privateHistory.newValue) as { note?: string };
                            return privateData.note ? <small>Ghi chú nội bộ: {privateData.note}</small> : null;
                          } catch { return null; }
                        })()}
                        <time>{formatComplaintTime(history.createdAt)}</time>
                      </article>
                    );
                  })}
                </section>
              )}
              {selectedComplaint.category !== "RETURN" && !isComplaintClosed && (
                <section className="admin-support-processing-data admin-support-order-resolution-form">
                  <div className="admin-support-business-actions-heading">
                    <span>KẾT QUẢ XỬ LÝ NGHIỆP VỤ</span>
                    <strong>Ghi nhận phương án và kết quả thực tế</strong>
                    <small>Lưu kết quả tạm thời để tiếp tục theo dõi, hoặc xác nhận hoàn tất khi nghiệp vụ đã thực sự kết thúc.</small>
                  </div>
                  {selectedComplaint.category === "ACCOUNT" && (
                    <div className="admin-support-wallet-adjustment">
                      <h3>Thao tác trạng thái tài khoản</h3>
                      <p>Trạng thái hiện tại: <strong>{selectedComplaint.account.status}</strong></p>
                      <label htmlFor="support-account-full-name">Họ và tên</label>
                      <input id="support-account-full-name" value={accountFullName} onChange={(event) => setAccountFullName(event.target.value)} disabled={accountActionLoading} />
                      <label htmlFor="support-account-email">Email</label>
                      <input id="support-account-email" type="email" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} disabled={accountActionLoading} />
                      <label htmlFor="support-account-phone">Số điện thoại</label>
                      <input id="support-account-phone" value={accountPhone} onChange={(event) => setAccountPhone(event.target.value)} disabled={accountActionLoading} />
                      <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleUpdateAccountProfile()} disabled={accountActionLoading}>
                        {accountActionLoading ? "Đang cập nhật..." : "Lưu thay đổi hồ sơ"}
                      </button>
                      {selectedComplaint.account.status === "ACTIVE" && (
                        <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleAccountStatusAction("LOCK")} disabled={accountActionLoading}>
                          {accountActionLoading ? "Đang xử lý..." : "Khóa tài khoản"}
                        </button>
                      )}
                      {selectedComplaint.account.status === "LOCKED" && (
                        <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleAccountStatusAction("UNLOCK")} disabled={accountActionLoading}>
                          {accountActionLoading ? "Đang xử lý..." : "Mở khóa tài khoản"}
                        </button>
                      )}
                      {selectedComplaint.account.status === "INACTIVE" && <p>Tài khoản đang ở trạng thái không hoạt động; không thể mở khóa bằng thao tác này.</p>}
                      <small>Thao tác được ghi vào lịch sử phiếu. Chỉ sử dụng sau khi xác minh yêu cầu và danh tính thành viên.</small>
                      {accountActionError && <p className="admin-support-error" role="alert">{accountActionError}</p>}
                    </div>
                  )}
                  {selectedComplaint.category === "COMMISSION" && (
                    <div className="admin-support-wallet-adjustment">
                      <h3>Thao tác hoa hồng</h3>
                      {selectedComplaint.details?.reference ? (
                        <>
                          <p>Mã giao dịch hoa hồng: #{selectedComplaint.details.reference}</p>
                          <p>Trạng thái hiện tại: {commissionActionStatus || selectedComplaint.details.referenceStatus || "Đang tải..."}</p>
                          {commissionActionStatus === "PENDING" && (
                            <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleCommissionAction("approve")} disabled={commissionActionLoading}>
                              {commissionActionLoading ? "Đang xử lý..." : "Kiểm tra điều kiện và duyệt hoa hồng"}
                            </button>
                          )}
                          {commissionActionStatus === "APPROVED" && (
                            <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleCommissionAction("pay")} disabled={commissionActionLoading}>
                              {commissionActionLoading ? "Đang thanh toán..." : "Thanh toán hoa hồng và cộng vào ví"}
                            </button>
                          )}
                          {commissionActionStatus === "PAID" && <p role="status">Hoa hồng đã được thanh toán vào ví người nhận.</p>}
                        </>
                      ) : (
                        <>
                          <p>Chưa có giao dịch hoa hồng liên kết với phiếu. Chọn một đơn hàng của thành viên được giới thiệu đã giao, đã thanh toán và đủ thời gian ghi nhận để tạo giao dịch hoa hồng.</p>
                          {commissionCandidatesLoading ? <small>Đang tìm đơn hàng đủ điều kiện...</small> : (
                            <>
                              <label htmlFor="commission-source-order">Đơn hàng đủ điều kiện</label>
                              <select id="commission-source-order" value={selectedCommissionOrderId} onChange={(event) => setSelectedCommissionOrderId(event.target.value)} disabled={commissionActionLoading}>
                                <option value="">Chọn đơn hàng</option>
                                {commissionCandidates.map((order) => (
                                  <option key={order.id} value={order.id}>
                                    {order.orderNumber} · {order.buyerName} · {Number(order.totalAmount).toLocaleString("vi-VN")} VNĐ
                                  </option>
                                ))}
                              </select>
                              {commissionCandidates.length === 0 && <small>Hiện không có đơn hàng nào đồng thời đáp ứng điều kiện đã giao, đã thanh toán, đến hạn hoa hồng và chưa có giao dịch hoa hồng. Không thể tự tạo giao dịch ngoài danh sách đủ điều kiện.</small>}
                              <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleCreateMissingCommission()} disabled={commissionActionLoading || !selectedCommissionOrderId}>
                                {commissionActionLoading ? "Đang ghi nhận..." : "Ghi nhận hoa hồng từ đơn hàng"}
                              </button>
                            </>
                          )}
                        </>
                      )}
                      {commissionActionError && <p className="admin-support-error" role="alert">{commissionActionError}</p>}
                    </div>
                  )}
                  {selectedComplaint.category === "WITHDRAWAL" && (
                    <div className="admin-support-wallet-adjustment">
                      <h3>Thao tác lệnh rút tiền</h3>
                      {selectedComplaint.details?.reference ? (
                        <>
                          <p>Mã lệnh rút tiền: #{selectedComplaint.details.reference}</p>
                          <p>Trạng thái hiện tại: {withdrawalActionStatus || selectedComplaint.details.referenceStatus || "Đang tải..."}</p>
                          {withdrawalActionStatus === "PENDING" && (
                            <>
                              <label htmlFor="withdrawal-reject-note">Lý do từ chối (nếu cần)</label>
                              <textarea id="withdrawal-reject-note" rows={2} value={withdrawalRejectNote} onChange={(event) => setWithdrawalRejectNote(event.target.value)} placeholder="Nêu rõ lý do từ chối lệnh rút tiền..." disabled={withdrawalActionLoading} />
                              <div className="admin-support-wallet-adjustment-actions">
                                <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleWithdrawalAction("approve")} disabled={withdrawalActionLoading}>
                                  {withdrawalActionLoading ? "Đang xử lý..." : "Duyệt lệnh rút tiền"}
                                </button>
                                <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleWithdrawalAction("reject")} disabled={withdrawalActionLoading || !withdrawalRejectNote.trim()}>
                                  Từ chối và giải phóng số dư
                                </button>
                              </div>
                            </>
                          )}
                          {withdrawalActionStatus === "APPROVED" && (
                            <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleWithdrawalAction("complete")} disabled={withdrawalActionLoading}>
                              {withdrawalActionLoading ? "Đang chi trả..." : "Hoàn tất chuyển tiền đến ngân hàng"}
                            </button>
                          )}
                          {withdrawalActionStatus === "COMPLETED" && <p role="status">Lệnh rút tiền đã hoàn tất chi trả.</p>}
                          {withdrawalActionStatus === "REJECTED" && <p role="status">Lệnh rút tiền đã bị từ chối; số dư giữ chỗ đã được giải phóng.</p>}
                        </>
                      ) : <p>Phiếu chưa liên kết lệnh rút tiền. Hãy kiểm tra mã lệnh trước khi xử lý.</p>}
                      {withdrawalActionError && <p className="admin-support-error" role="alert">{withdrawalActionError}</p>}
                    </div>
                  )}
                  {selectedComplaint.category === "WALLET" && (
                    <div className="admin-support-wallet-adjustment">
                      <h3>Điều chỉnh số dư ví thực tế</h3>
                      <p>Thao tác này tạo phiếu điều chỉnh có thời hạn 15 phút. Số dư chỉ thay đổi sau khi Admin xác nhận lại bằng mật khẩu.</p>
                      {walletAdjustmentStatus !== "COMPLETED" && (
                        <>
                          <label htmlFor="wallet-adjustment-direction">Loại điều chỉnh</label>
                          <select id="wallet-adjustment-direction" value={walletAdjustmentDirection} onChange={(event) => setWalletAdjustmentDirection(event.target.value as "CREDIT" | "DEBIT")} disabled={walletAdjustmentLoading || walletAdjustmentStatus === "PENDING"}>
                            <option value="CREDIT">Cộng tiền vào ví</option>
                            <option value="DEBIT">Trừ tiền khỏi ví</option>
                          </select>
                          <label htmlFor="wallet-adjustment-amount">Số tiền (VNĐ)</label>
                          <input id="wallet-adjustment-amount" type="number" min="0.01" step="0.01" value={walletAdjustmentAmount} onChange={(event) => setWalletAdjustmentAmount(event.target.value)} placeholder="Nhập số tiền cần điều chỉnh" disabled={walletAdjustmentLoading || walletAdjustmentStatus === "PENDING"} />
                          <label htmlFor="wallet-adjustment-reason">Lý do điều chỉnh</label>
                          <select id="wallet-adjustment-reason" value={walletAdjustmentReason} onChange={(event) => setWalletAdjustmentReason(event.target.value as typeof walletAdjustmentReason)} disabled={walletAdjustmentLoading || walletAdjustmentStatus === "PENDING"}>
                            {selectedComplaint.account.platform === "MEMBER" && <option value="MEMBER_COMPLAINT">Xử lý khiếu nại thành viên</option>}
                            {selectedComplaint.account.platform === "FRANCHISE" && <option value="FRANCHISE_COMPLAINT">Xử lý khiếu nại Franchise</option>}
                            <option value="TRANSACTION_CORRECTION">Điều chỉnh sai lệch giao dịch</option>
                            <option value="COMPENSATION">Bồi hoàn / đền bù</option>
                            <option value="OTHER">Lý do khác</option>
                          </select>
                          <label htmlFor="wallet-adjustment-note">Căn cứ / ghi chú điều chỉnh</label>
                          <textarea id="wallet-adjustment-note" rows={2} value={walletAdjustmentNote} onChange={(event) => setWalletAdjustmentNote(event.target.value)} placeholder="Ghi rõ căn cứ đối soát, giao dịch liên quan và lý do cộng/trừ..." disabled={walletAdjustmentLoading || walletAdjustmentStatus === "PENDING"} />
                          {walletAdjustmentStatus !== "PENDING" && (
                            <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleCreateWalletAdjustment()} disabled={walletAdjustmentLoading}>
                              {walletAdjustmentLoading ? "Đang tạo phiếu..." : "Tạo phiếu điều chỉnh ví"}
                            </button>
                          )}
                        </>
                      )}
                      {walletAdjustmentTicketCode && walletAdjustmentStatus === "PENDING" && (
                        <div className="admin-support-wallet-adjustment-confirm">
                          <strong>Phiếu {walletAdjustmentTicketCode} · Đang chờ xác nhận</strong>
                          <p>{walletAdjustmentDirection === "CREDIT" ? "Cộng" : "Trừ"} {Number(walletAdjustmentAmount).toLocaleString("vi-VN")} VNĐ. Chưa có thay đổi số dư.</p>
                          <label htmlFor="wallet-adjustment-password">Mật khẩu Admin xác nhận</label>
                          <input id="wallet-adjustment-password" type="password" autoComplete="current-password" value={walletAdjustmentPassword} onChange={(event) => setWalletAdjustmentPassword(event.target.value)} disabled={walletAdjustmentLoading} />
                          <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleConfirmWalletAdjustment()} disabled={walletAdjustmentLoading}>
                            {walletAdjustmentLoading ? "Đang xác nhận..." : "Xác nhận thực hiện cộng / trừ tiền"}
                          </button>
                          <button type="button" className="admin-support-order-resolution-save" onClick={() => void loadComplaintDetail(selectedComplaint.id)} disabled={walletAdjustmentLoading}>
                            Cập nhật trạng thái phiếu điều chỉnh
                          </button>
                        </div>
                      )}
                      {walletAdjustmentStatus === "COMPLETED" && (
                        <p role="status">Đã hoàn tất điều chỉnh ví. Mã phiếu: {walletAdjustmentTicketCode}</p>
                      )}
                      {walletAdjustmentStatus === "EXPIRED" && (
                        <p role="status">Phiếu điều chỉnh {walletAdjustmentTicketCode} đã hết hạn. Số dư không thay đổi; Admin có thể tạo phiếu mới sau khi rà soát lại số tiền và căn cứ điều chỉnh.</p>
                      )}
                      {walletAdjustmentError && <p className="admin-support-error" role="alert">{walletAdjustmentError}</p>}
                    </div>
                  )}
                  {selectedComplaint.category === "ORDER" && <small>Các nghiệp vụ giao lại, thu hồi, gửi bù, đổi hàng, hoàn tiền hoặc yêu cầu hãng vận chuyển vẫn phải để ở trạng thái đang xử lý cho đến khi có xác nhận thực hiện thực tế. Hệ thống hiện chưa tích hợp hãng vận chuyển hoặc cổng hoàn tiền.</small>}
                  {selectedComplaint.category === "PAYMENT" && <small>Đối soát và xác nhận thanh toán có thể thực hiện tại đây. Hoàn tiền hoặc tra soát ngân hàng bên ngoài chưa có tích hợp tự động; không đánh dấu hoàn tất khi chưa có chứng từ thực tế.</small>}
                  <label htmlFor="order-resolution-outcome">Kết quả / phương án xử lý</label>
                  <select id="order-resolution-outcome" value={orderResolutionOutcome} onChange={(event) => setOrderResolutionOutcome(event.target.value)} disabled={orderResolutionSaving}>
                    <option value="">Chọn kết quả xử lý</option>
                    {getBusinessResolutionOptions(selectedComplaint.category, selectedComplaint.subject).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                  <label htmlFor="order-resolution-execution">Tiến độ thực hiện</label>
                  <select id="order-resolution-execution" value={orderResolutionExecution} onChange={(event) => setOrderResolutionExecution(event.target.value as "PENDING" | "COMPLETED")} disabled={orderResolutionSaving}>
                    <option value="PENDING">Chưa hoàn tất – tiếp tục theo dõi</option>
                    <option value="COMPLETED">Đã hoàn tất nghiệp vụ</option>
                  </select>
                  <label htmlFor="order-resolution-summary">Kết quả xác minh / việc đã thực hiện</label>
                  <textarea id="order-resolution-summary" rows={3} value={orderResolutionSummary} onChange={(event) => setOrderResolutionSummary(event.target.value)} placeholder="Ví dụ: Đã đối soát dữ liệu giao dịch, xác nhận trạng thái và thực hiện điều chỉnh cần thiết..." disabled={orderResolutionSaving} />
                  <label htmlFor="order-resolution-member-message">Nội dung thông báo cho thành viên</label>
                  <textarea id="order-resolution-member-message" rows={3} value={orderResolutionMemberMessage} onChange={(event) => setOrderResolutionMemberMessage(event.target.value)} placeholder="Tin nhắn này sẽ được gửi trực tiếp vào khung chat của thành viên..." disabled={orderResolutionSaving} />
                  <label htmlFor="order-resolution-internal-note">Ghi chú nội bộ (không hiển thị cho thành viên)</label>
                  <textarea id="order-resolution-internal-note" rows={2} value={orderResolutionInternalNote} onChange={(event) => setOrderResolutionInternalNote(event.target.value)} placeholder="Thông tin đối soát, mã vận đơn, người liên hệ..." disabled={orderResolutionSaving} />
                  {orderResolutionError && <p className="admin-support-error" role="alert">{orderResolutionError}</p>}
                  <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleSaveOrderResolution()} disabled={orderResolutionSaving}>
                    {orderResolutionSaving ? "Đang lưu kết quả..." : orderResolutionExecution === "COMPLETED" ? "Lưu và hoàn tất phiếu" : "Lưu kết quả, tiếp tục theo dõi"}
                  </button>
                </section>
              )}
              {selectedComplaint.category === "ORDER" && selectedComplaint.details?.orderNumber && !isComplaintClosed && (
                <section className="admin-support-processing-data admin-support-order-data">
                  <h3>Thao tác trạng thái đơn hàng</h3>
                  {selectedComplaint.details.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now() && <div className="admin-support-order-review-lock" role="alert"><strong>🔒 Đang khóa duyệt hoa hồng</strong><span>Dự kiến mở khóa: {formatComplaintTime(selectedComplaint.details.commissionReviewUntil)}</span><small>Các nút cập nhật trạng thái tạm thời bị vô hiệu hóa.</small></div>}
                  <p>Trạng thái hiện tại: <strong>{orderActionStatus || selectedComplaint.details.orderStatusCode || "Đang cập nhật"}</strong></p>
                  <small>Chỉ cập nhật sau khi đã xác minh với dữ liệu đơn hàng. Hệ thống hiện chưa kết nối trực tiếp hãng vận chuyển; thao tác này chỉ cập nhật vòng đời đơn hàng nội bộ.</small>
                  <div className="admin-support-wallet-adjustment-actions">
                    {orderActionStatus === "PENDING" && <>
                      <button type="button" onClick={() => void handleOrderStatusAction("CONFIRMED")} disabled={orderActionLoading || Boolean(selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now())}>Xác nhận đơn</button>
                      {selectedComplaint.details?.orderPaymentStatus !== "PAID" && <button type="button" onClick={() => void handleOrderStatusAction("CANCELLED")} disabled={orderActionLoading || Boolean(selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now())}>Hủy đơn</button>}
                    </>}
                    {orderActionStatus === "CONFIRMED" && <>
                      <button type="button" onClick={() => void handleOrderStatusAction("PROCESSING")} disabled={orderActionLoading || Boolean(selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now())}>Chuyển chuẩn bị hàng</button>
                      {selectedComplaint.details?.orderPaymentStatus !== "PAID" && <button type="button" onClick={() => void handleOrderStatusAction("CANCELLED")} disabled={orderActionLoading || Boolean(selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now())}>Hủy đơn</button>}
                    </>}
                    {orderActionStatus === "PROCESSING" && <>
                      <button type="button" onClick={() => void handleOrderStatusAction("SHIPPING")} disabled={orderActionLoading || Boolean(selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now())}>Xác nhận bàn giao vận chuyển</button>
                      {selectedComplaint.details?.orderPaymentStatus !== "PAID" && <button type="button" onClick={() => void handleOrderStatusAction("CANCELLED")} disabled={orderActionLoading || Boolean(selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now())}>Hủy đơn</button>}
                    </>}
                    {orderActionStatus === "SHIPPING" && (
                      <button type="button" onClick={() => void handleOrderStatusAction("DELIVERED")} disabled={orderActionLoading || Boolean(selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now())}>Xác nhận đã giao hàng</button>
                    )}
                    {["DELIVERED", "CANCELLED", "RETURNED"].includes(orderActionStatus) && <p>Đơn hàng đã ở trạng thái kết thúc; không có thao tác chuyển trạng thái thông thường.</p>}
                  </div>
                  {orderActionError && <p className="admin-support-error" role="alert">{orderActionError}</p>}
                </section>
              )}
              {selectedComplaint.category === "ORDER" && selectedComplaint.details?.orderNumber && (
                <section className="admin-support-processing-data admin-support-order-data">
                  <h3>Thông tin đơn hàng liên quan</h3>
                  <dl>
                    <div><dt>Mã đơn hàng</dt><dd>{selectedComplaint.details.orderNumber}</dd></div>
                    <div><dt>Trạng thái đơn</dt><dd>{selectedComplaint.details.referenceStatus ?? selectedComplaint.details.orderStatusCode ?? "Đang cập nhật"}</dd></div>
                    <div><dt>Thanh toán</dt><dd>{selectedComplaint.details.orderPaymentStatus ?? "—"} · {selectedComplaint.details.orderPaymentMethod ?? "—"}</dd></div>
                    <div><dt>Giá trị đơn</dt><dd>{selectedComplaint.details.amount ? `${Number(selectedComplaint.details.amount).toLocaleString("vi-VN")} VNĐ` : "—"}</dd></div>
                    <div><dt>Sản phẩm</dt><dd>{selectedComplaint.details.orderItemsSummary ?? "—"}</dd></div>
                    <div><dt>Ngày đặt</dt><dd>{selectedComplaint.details.orderCreatedAt ? formatComplaintTime(selectedComplaint.details.orderCreatedAt) : "—"}</dd></div>
                    {selectedComplaint.details.orderShippedAt && <div><dt>Bàn giao vận chuyển</dt><dd>{formatComplaintTime(selectedComplaint.details.orderShippedAt)}</dd></div>}
                    {selectedComplaint.details.orderDeliveredAt && <div><dt>Hệ thống ghi nhận đã giao</dt><dd>{formatComplaintTime(selectedComplaint.details.orderDeliveredAt)}</dd></div>}
                    {selectedComplaint.details.orderEstimatedDeliveryAt && <div><dt>Dự kiến giao</dt><dd>{formatComplaintTime(selectedComplaint.details.orderEstimatedDeliveryAt)}</dd></div>}
                  </dl>
                </section>
              )}
              {selectedComplaint.category === "ORDER" && selectedComplaint.details?.orderIssueType && (
                <section className="admin-support-processing-data admin-support-order-issue-data">
                  <h3>Chi tiết vấn đề thành viên phản ánh</h3>
                  <dl>
                    <div><dt>Loại vấn đề</dt><dd>{selectedComplaint.details.orderIssueType}</dd></div>
                    {selectedComplaint.details.orderIssueItem && <div><dt>Sản phẩm liên quan</dt><dd>{selectedComplaint.details.orderIssueItem}</dd></div>}
                    {selectedComplaint.details.orderIssueExpected && <div><dt>Thông tin đang hiển thị</dt><dd>{selectedComplaint.details.orderIssueExpected}</dd></div>}
                    {selectedComplaint.details.orderIssueActual && <div><dt>Thông tin thành viên cung cấp</dt><dd>{selectedComplaint.details.orderIssueActual}</dd></div>}
                    {selectedComplaint.details.description && <div><dt>Mô tả bổ sung</dt><dd>{selectedComplaint.details.description}</dd></div>}
                  </dl>
                </section>
              )}
              {selectedComplaint.details && Object.values(selectedComplaint.details).some(Boolean) ? (
                <section className="admin-support-processing-data">
                  <h3>Thông tin Member cung cấp</h3>
                  <dl>
                    {selectedComplaint.details.referenceLabel && <div><dt>Đối tượng tham chiếu</dt><dd>{selectedComplaint.details.referenceLabel}</dd></div>}
                    {selectedComplaint.details.referenceCode && <div><dt>Mã / nội dung giao dịch</dt><dd>{selectedComplaint.details.referenceCode}</dd></div>}
                    {selectedComplaint.details.referenceStatus && <div><dt>Trạng thái ghi nhận</dt><dd>{selectedComplaint.details.referenceStatus}</dd></div>}
                    {selectedComplaint.details.amount && <div><dt>Số tiền liên quan</dt><dd>{Number(selectedComplaint.details.amount).toLocaleString("vi-VN")} VNĐ</dd></div>}
                    {selectedComplaint.details.occurredAt && <div><dt>Thời điểm phát sinh</dt><dd>{new Date(selectedComplaint.details.occurredAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</dd></div>}
                    {selectedComplaint.details.description && <div><dt>Mô tả của thành viên</dt><dd>{selectedComplaint.details.description}</dd></div>}
                  </dl>
                </section>
              ) : (
                <div className="admin-support-processing-empty">Phiếu chưa có dữ liệu tham chiếu được đính kèm.</div>
              )}
{selectedComplaint?.category === "PAYMENT" && selectedComplaint.details?.reference && !isComplaintClosed && (
            <section className="admin-support-topup-review">
              <div className="admin-support-business-actions-heading">
                <span>ĐỐI SOÁT THANH TOÁN</span>
                <strong>{selectedComplaint.subject === "Kiểm tra nạp tiền" ? "Xác minh giao dịch trước khi cộng tiền" : "Xác minh giao dịch trước khi cập nhật thanh toán đơn hàng"}</strong>
                <small>Chỉ chọn giao dịch ngân hàng có nội dung chuyển khoản trùng khớp. Hệ thống sẽ kiểm tra lại số tiền, tài khoản nhận, thời hạn và trạng thái để ngăn ghi nhận trùng.</small>
              </div>
              {walletAdjustmentStatus === "PENDING" && walletAdjustmentTicketCode ? (
                <div className="admin-support-wallet-adjustment-confirm">
                  <strong>Phiếu {walletAdjustmentTicketCode} · Đang chờ Admin khác xác nhận</strong>
                  <p>Hệ thống sẽ cộng đúng {Number(walletAdjustmentAmount).toLocaleString("vi-VN")} VNĐ thực nhận. Lệnh nạp tiền gốc sẽ chuyển COMPLETED và lưu receivedAmount theo số tiền thực tế.</p>
                  <label htmlFor="topup-adjustment-password">Mật khẩu Admin xác nhận</label>
                  <input id="topup-adjustment-password" type="password" autoComplete="current-password" value={walletAdjustmentPassword} onChange={(event) => setWalletAdjustmentPassword(event.target.value)} disabled={walletAdjustmentLoading} />
                  <button type="button" className="admin-support-order-resolution-save" onClick={() => void handleConfirmWalletAdjustment()} disabled={walletAdjustmentLoading || !walletAdjustmentPassword}>
                    {walletAdjustmentLoading ? "Đang xác nhận..." : "Xác nhận cộng đúng tiền thực nhận"}
                  </button>
                  <small>Admin tạo phiếu không được tự xác nhận phiếu này.</small>
                  {walletAdjustmentError && <p className="admin-support-error" role="alert">{walletAdjustmentError}</p>}
                </div>
              ) : topUpActionCompleted ? (
                <p className="admin-support-topup-success">{topUpActionMessage}</p>
              ) : (
                <>
                  <label htmlFor="topup-bank-transaction">Giao dịch ngân hàng khớp nội dung</label>
                  <select
                    id="topup-bank-transaction"
                    value={selectedTopUpBankTransactionId}
                    onChange={(event) => setSelectedTopUpBankTransactionId(event.target.value)}
                    disabled={topUpTransactionsLoading || topUpActionLoading}
                  >
                    <option value="">Chọn giao dịch đối soát</option>
                    {pendingTopUpTransactions
                      .filter((transaction) => Boolean(selectedComplaint.details?.referenceCode) && transaction.description?.trim() === selectedComplaint.details?.referenceCode)
                      .map((transaction) => (
                        <option key={transaction.id} value={transaction.id}>
                          {Number(transaction.amount).toLocaleString("vi-VN")} VNĐ · {new Date(transaction.createdAt).toLocaleString("vi-VN")} · {transaction.fromBankAccount?.accountNumber ?? "Không rõ tài khoản gửi"}
                        </option>
                      ))}
                  </select>
                  {topUpTransactionsLoading && <small>Đang tải giao dịch ngân hàng...</small>}
                  {!topUpTransactionsLoading && pendingTopUpTransactions.filter((transaction) => Boolean(selectedComplaint.details?.referenceCode) && transaction.description?.trim() === selectedComplaint.details?.referenceCode).length === 0 && (
                    <small>Chưa tìm thấy giao dịch chưa đối soát có nội dung chuyển khoản trùng khớp. Không thể cộng tiền nếu chưa xác minh được giao dịch thực tế.</small>
                  )}
                  <textarea
                    rows={2}
                    value={topUpAdminNote}
                    onChange={(event) => setTopUpAdminNote(event.target.value)}
                    placeholder="Ghi chú đối soát (không bắt buộc)"
                    disabled={topUpActionLoading}
                  />
                  {selectedComplaint.subject === "Kiểm tra nạp tiền" && <div className="admin-support-topup-reject">
                    <textarea
                      rows={2}
                      value={topUpRejectReason}
                      onChange={(event) => setTopUpRejectReason(event.target.value)}
                      placeholder="Lý do từ chối nếu giao dịch không hợp lệ..."
                      disabled={topUpActionLoading}
                    />
                  </div>}
                  {topUpTransactionsError && <p role="alert" className="admin-support-error">{topUpTransactionsError}</p>}
                  <div className="admin-support-topup-actions">
                    <button
                      type="button"
                      onClick={() => void handleApproveTopUp()}
                      disabled={topUpActionLoading || topUpTransactionsLoading || !selectedTopUpBankTransactionId}
                    >
                      {topUpActionLoading ? "Đang xử lý..." : selectedComplaint.subject === "Kiểm tra nạp tiền" ? "Xác nhận và cộng tiền" : "Xác nhận thanh toán đơn hàng"}
                    </button>
                    {selectedComplaint.subject === "Kiểm tra nạp tiền" && <button
                      type="button"
                      className="admin-support-topup-reject-button"
                      onClick={() => void handleRejectTopUp()}
                      disabled={topUpActionLoading}
                    >
                      Từ chối giao dịch
                    </button>}
                  </div>
                </>
              )}
            </section>
          )}

            </div>
            <footer className="admin-support-processing-modal-footer">
              <span>Đóng bảng này không làm mất nội dung chat hoặc vị trí cuộn hiện tại.</span>
              <button type="button" onClick={() => setShowProcessingModal(false)}>Quay lại cuộc trò chuyện</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

export default AdminMemberSupportPage;
