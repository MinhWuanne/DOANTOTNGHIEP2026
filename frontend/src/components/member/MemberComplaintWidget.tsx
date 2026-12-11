import {
    useCallback,
    useEffect,
    useState,
    type ChangeEvent,
    type FormEvent,
} from "react";

import { getAccessToken } from "../../utils/auth";
import {
    createMemberComplaint,
    downloadMemberComplaintAttachment,
    getMemberComplaintById,
    getMemberComplaints,
    sendMemberComplaintMessage,
    sendMemberComplaintMessageWithAttachment,
    type ComplaintCategory,
    type ComplaintStatus,
    type MemberComplaintDetail,
    type MemberComplaintListItem,
    getMemberComplaintReferences,
    type MemberComplaintReferenceOption,
} from "../../services/api/member-complaint.api";

import "./MemberComplaintWidget.css";

type WidgetView = "list" | "create" | "detail";

const CATEGORY_OPTIONS: {
    value: ComplaintCategory;
    label: string;
}[] = [
        { value: "ORDER", label: "Đơn hàng" },
        { value: "PAYMENT", label: "Thanh toán" },
        { value: "RETURN", label: "Đổi trả / hoàn tiền" },
        { value: "WALLET", label: "Ví thành viên" },
        { value: "COMMISSION", label: "Hoa hồng" },
        { value: "WITHDRAWAL", label: "Rút tiền" },
        { value: "ACCOUNT", label: "Tài khoản" },
        { value: "FEEDBACK", label: "Góp ý dịch vụ" },
        { value: "OTHER", label: "Vấn đề khác" },
    ];

const SUBJECT_SUGGESTIONS: Record<ComplaintCategory, string[]> = {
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

function getDefaultComplaintContent(subject: string, referenceLabel = "") {
    const subjectText: Record<string, string> = {
        "Theo dõi tiến trình đơn hàng": "Tôi muốn kiểm tra tiến trình đơn hàng",
        "Vấn đề khi nhận hàng": "Tôi muốn phản ánh vấn đề sau khi nhận hàng",
        "Sai sót thông tin đơn hàng": "Tôi muốn kiểm tra thông tin đơn hàng",
        "Kiểm tra nạp tiền": "Tôi muốn kiểm tra lệnh nạp tiền vào ví",
        "Đã thanh toán nhưng đơn hàng chưa cập nhật": "Tôi đã thanh toán nhưng đơn hàng chưa được cập nhật",
        "Bị trừ tiền nhưng giao dịch chưa được ghi nhận": "Tài khoản thanh toán của tôi đã bị trừ tiền nhưng giao dịch chưa được ghi nhận",
        "Kiểm tra tình trạng yêu cầu đổi trả": "Tôi muốn kiểm tra tình trạng yêu cầu đổi trả",
        "Yêu cầu đổi trả bị từ chối hoặc xử lý sai": "Tôi muốn khiếu nại kết quả xử lý yêu cầu đổi trả",
        "Vấn đề trong quá trình đổi trả": "Tôi đang gặp vấn đề trong quá trình đổi trả",
        "Kiểm tra biến động số dư ví": "Tôi muốn kiểm tra biến động số dư ví",
        "Số dư ví không chính xác": "Số dư ví của tôi có vẻ không chính xác",
        "Giao dịch ví không rõ nguồn gốc": "Tôi không nhận ra giao dịch này trên ví",
        "Hoa hồng chưa được ghi nhận": "Tôi muốn kiểm tra hoa hồng chưa được ghi nhận",
        "Hoa hồng chưa được thanh toán": "Tôi muốn kiểm tra tình trạng thanh toán hoa hồng",
        "Số tiền hoa hồng không chính xác": "Tôi muốn kiểm tra cách tính hoa hồng",
        "Kiểm tra tình trạng rút tiền": "Tôi muốn kiểm tra tình trạng lệnh rút tiền",
        "Đã rút tiền nhưng chưa nhận được tiền": "Lệnh rút tiền của tôi đã được xử lý nhưng tôi chưa nhận được tiền",
        "Lệnh rút tiền bị từ chối": "Tôi muốn biết lý do lệnh rút tiền bị từ chối",
        "Không thể đăng nhập": "Tôi không thể đăng nhập vào tài khoản",
        "Tài khoản bị khóa hoặc hạn chế": "Tôi muốn kiểm tra tình trạng khóa hoặc hạn chế tài khoản",
        "Cập nhật thông tin tài khoản": "Tôi cần hỗ trợ cập nhật thông tin tài khoản",
        "Góp ý trải nghiệm mua sắm": "Tôi muốn góp ý về trải nghiệm mua sắm",
        "Góp ý chất lượng sản phẩm": "Tôi muốn góp ý về chất lượng sản phẩm",
        "Góp ý dịch vụ chăm sóc khách hàng": "Tôi muốn góp ý về dịch vụ chăm sóc khách hàng",
        "Cần tư vấn thêm": "Tôi cần được tư vấn thêm",
        "Lỗi khi sử dụng hệ thống": "Tôi gặp lỗi khi sử dụng hệ thống",
        "Vấn đề chưa được phân loại": "Vấn đề của tôi chưa nằm trong các danh mục trên",
    };
    const prefix = subjectText[subject] ?? "Tôi cần hỗ trợ về vấn đề này";
    const referenceSuffix = referenceLabel ? ` liên quan đến ${referenceLabel}` : "";
    return `${prefix}${referenceSuffix}.`;
}

const STATUS_LABELS: Record<ComplaintStatus, string> = {
    PENDING: "Chờ tiếp nhận",
    IN_PROGRESS: "Đang xử lý",
    RESOLVED: "Đã giải quyết",
    REJECTED: "Từ chối",
};

function formatDate(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getCategoryLabel(category: ComplaintCategory): string {
    return (
        CATEGORY_OPTIONS.find((option) => option.value === category)?.label ??
        category
    );
}

function getErrorMessage(error: unknown): string {
    if (!(error instanceof Error)) {
        return "Đã xảy ra lỗi. Vui lòng thử lại.";
    }

    const messages: Record<string, string> = {
        COMPLAINT_LIST_FAILED: "Không thể tải danh sách khiếu nại.",
        COMPLAINT_DETAIL_FAILED: "Không thể tải chi tiết khiếu nại.",
        COMPLAINT_CREATE_FAILED: "Không thể tạo khiếu nại.",
        COMPLAINT_MESSAGE_SEND_FAILED: "Không thể gửi tin nhắn.",
        COMPLAINT_ATTACHMENT_SEND_FAILED: "Không thể gửi tin nhắn kèm tệp.",
        COMPLAINT_ATTACHMENT_DOWNLOAD_FAILED: "Không thể tải tệp đính kèm.",
        COMPLAINT_REFERENCE_NOT_OWNED: "Bản ghi tham chiếu không thuộc tài khoản của bạn. Vui lòng chọn lại từ danh sách.",
        COMPLAINT_CONTEXT_FETCH_FAILED: "Không thể tải dữ liệu nghiệp vụ liên quan.",
        COMPLAINT_REFERENCE_REQUIRED: "Vui lòng chọn bản ghi nghiệp vụ liên quan trước khi gửi yêu cầu.",
        COMPLAINT_RETURN_REFERENCE_REQUIRED: "Bạn cần có yêu cầu đổi trả đã tạo trước khi gửi yêu cầu hỗ trợ.",
        COMPLAINT_TOPUP_OUTSIDE_SUPPORT_WINDOW: "Luồng hỗ trợ nạp tiền chỉ áp dụng cho lệnh đang chờ được tạo trong 24 giờ gần nhất.",
        COMPLAINT_ORDER_ALREADY_DELIVERED: "Đơn hàng đã giao. Vui lòng chọn chủ đề Vấn đề khi nhận hàng.",
        COMPLAINT_ORDER_NOT_DELIVERED: "Chủ đề này chỉ áp dụng cho đơn hàng đã giao thành công.",
    };

    return messages[error.message] ?? error.message;
}

function isComplaintClosed(status: ComplaintStatus): boolean {
    return status === "RESOLVED" || status === "REJECTED";
}

const ORDER_CONFIRMATION_MESSAGE = "__ORDER_CONFIRMATION_CARD__";

function parseOrderResolutionRecord(value: string | null) {
    if (!value) return null;
    try {
        const parsed = JSON.parse(value) as Record<string, unknown>;
        if (typeof parsed.outcomeLabel !== "string" || typeof parsed.resultSummary !== "string") return null;
        return parsed as { outcomeLabel: string; executionStatus: "PENDING" | "COMPLETED"; resultSummary: string; memberMessage: string };
    } catch { return null; }
}

function getOrderTrackingMessage(statusCode?: string): string {
    const messages: Record<string, string> = {
        PENDING: "Đơn hàng đã được ghi nhận và đang chờ xác nhận.",
        CONFIRMED: "Đơn hàng đã được xác nhận và đang chờ xử lý.",
        PROCESSING: "Đơn hàng đang được chuẩn bị trước khi bàn giao cho đơn vị vận chuyển.",
        SHIPPED: "Đơn hàng đã được bàn giao cho đơn vị vận chuyển.",
        CANCELLED: "Đơn hàng đã bị hủy. Nếu bạn cho rằng thông tin này không chính xác, hãy liên hệ bộ phận hỗ trợ.",
        RETURNED: "Đơn hàng đã được ghi nhận hoàn trả.",
    };
    return messages[statusCode ?? ""] ?? "Trạng thái đơn hàng đang được hệ thống cập nhật.";
}

export default function MemberComplaintWidget() {
    const [isOpen, setIsOpen] = useState(false);
    const [view, setView] = useState<WidgetView>("list");
    const [complaints, setComplaints] = useState<MemberComplaintListItem[]>([]);
    const [selectedComplaint, setSelectedComplaint] =
        useState<MemberComplaintDetail | null>(null);

    const [category, setCategory] = useState<ComplaintCategory>("ORDER");
    const [subject, setSubject] = useState("");
    const [initialContent, setInitialContent] = useState("");
    const [reference, setReference] = useState("");
    const [referenceOptions, setReferenceOptions] = useState<MemberComplaintReferenceOption[]>([]);
    const [referencesLoading, setReferencesLoading] = useState(false);
    const [amount, setAmount] = useState("");
    const [occurredAt, setOccurredAt] = useState("");
    const [orderIssueType, setOrderIssueType] = useState("");
    const [orderIssueItem, setOrderIssueItem] = useState("");
    const [orderIssueExpected, setOrderIssueExpected] = useState("");
    const [orderIssueActual, setOrderIssueActual] = useState("");
    const [message, setMessage] = useState("");
    const [attachment, setAttachment] = useState<File | null>(null);

    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [showEarlierMessages, setShowEarlierMessages] = useState(false);
    const [showClosedHistory, setShowClosedHistory] = useState(false);

    //   const accessToken = getAccessToken("MEMBER");

    const loadComplaints = useCallback(async () => {
        const token = getAccessToken("MEMBER");

        if (!token) {
            setError("Vui lòng đăng nhập tài khoản Member để sử dụng hỗ trợ.");
            return;
        }

        setIsLoading(true);
        setError("");

        try {
            const result = await getMemberComplaints(token);
            setComplaints(result);
        } catch (loadError) {
            setError(getErrorMessage(loadError));
        } finally {
            setIsLoading(false);
        }
    }, []);

    const openComplaint = useCallback(async (complaintId: string) => {
        const token = getAccessToken("MEMBER");

        if (!token) {
            setError("Vui lòng đăng nhập lại tài khoản Member.");
            return;
        }

        setIsLoading(true);
        setError("");
        setNotice("");

        try {
            const detail = await getMemberComplaintById(token, complaintId);
            setSelectedComplaint(detail);
            setShowEarlierMessages(false);
            setShowClosedHistory(false);
            setView("detail");
        } catch (detailError) {
            setError(getErrorMessage(detailError));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        void loadComplaints();
    }, [isOpen, loadComplaints]);

    useEffect(() => {
        if (!isOpen || view !== "create") return;
        const token = getAccessToken("MEMBER");
        if (!token) return;
        let cancelled = false;
        setReferencesLoading(true);
        setReferenceOptions([]);
        void getMemberComplaintReferences(token, category, subject || undefined)
            .then((options: MemberComplaintReferenceOption[]) => {
                if (!cancelled) setReferenceOptions(options);
            })
            .catch(() => {
                if (!cancelled) setReferenceOptions([]);
            })
            .finally(() => {
                if (!cancelled) setReferencesLoading(false);
            });
        return () => { cancelled = true; };
    }, [isOpen, view, category, subject]);


    useEffect(() => {
        if (!isOpen || document.visibilityState !== "visible") {
            return;
        }

        let cancelled = false;

        const refreshConversation = async () => {
            const token = getAccessToken("MEMBER");

            if (!token || cancelled) {
                return;
            }

            try {
                if (view === "detail" && selectedComplaint?.id) {
                    const latest = await getMemberComplaintById(
                        token,
                        selectedComplaint.id,
                    );

                    if (!cancelled) {
                        setSelectedComplaint((current) => {
                            if (current?.id !== latest.id) {
                                return current;
                            }

                            return latest;
                        });
                    }
                } else if (view === "list") {
                    const latest = await getMemberComplaints(token);

                    if (!cancelled) {
                        setComplaints(latest);
                    }
                }
            } catch {
                // Lỗi polling tạm thời không làm gián đoạn cuộc trò chuyện.
                // Người dùng vẫn có thể dùng nút làm mới hoặc gửi tin nhắn.
            }
        };

        const intervalMs = view === "detail" ? 3000 : 12000;

        const timerId = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void refreshConversation();
            }
        }, intervalMs);

        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                void refreshConversation();
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            cancelled = true;
            window.clearInterval(timerId);
            document.removeEventListener(
                "visibilitychange",
                handleVisibilityChange,
            );
        };
    }, [isOpen, view, selectedComplaint?.id]);

    const handleCreateComplaint = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const token = getAccessToken("MEMBER");

        if (!token) {
            setError("Vui lòng đăng nhập tài khoản Member để tạo khiếu nại.");
            return;
        }

        if (!subject.trim() || !initialContent.trim()) {
            setError("Vui lòng chọn một chủ đề và mô tả nội dung cần hỗ trợ.");
            return;
        }
        const isOrderIssue = category === "ORDER" && (subject === "Vấn đề khi nhận hàng" || subject === "Sai sót thông tin đơn hàng");
        if (isOrderIssue && !reference) {
            setError("Vui lòng chọn đơn hàng cần được hỗ trợ.");
            return;
        }
        if (isOrderIssue && !orderIssueType) {
            setError("Vui lòng chọn loại vấn đề cụ thể để Admin xác minh chính xác.");
            return;
        }
        if (subject === "Sai sót thông tin đơn hàng" && (!orderIssueExpected.trim() || !orderIssueActual.trim())) {
            setError("Vui lòng nhập thông tin đang hiển thị và thông tin chính xác cần điều chỉnh.");
            return;
        }

        setIsSubmitting(true);
        setError("");
        setNotice("");

        try {
            const created = await createMemberComplaint(token, {
                category,
                subject: subject.trim(),
                content: initialContent.trim(),
                details: {
                    reference,
                    referenceLabel: referenceOptions.find((option) => option.value === reference)?.label ?? "",
                    amount,
                    occurredAt,
                    description: initialContent.trim(),
                    orderIssueType,
                    orderIssueItem,
                    orderIssueExpected,
                    orderIssueActual,
                },
            });

            setSubject("");
            setInitialContent("");
            setReference("");
            setAmount("");
            setOccurredAt("");
            setOrderIssueType("");
            setOrderIssueItem("");
            setOrderIssueExpected("");
            setOrderIssueActual("");
            setCategory("ORDER");

            await loadComplaints();
            await openComplaint(created.id);
            setNotice("Khiếu nại đã được gửi.");
        } catch (createError) {
            setError(getErrorMessage(createError));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSelectOrderForTracking = async (option: MemberComplaintReferenceOption) => {
        setError("");
        setNotice("");
        setReference(option.value);

        if (option.statusCode !== "DELIVERED") {
            return;
        }

        const token = getAccessToken("MEMBER");
        if (!token) {
            setError("Vui lòng đăng nhập lại tài khoản Member.");
            return;
        }

        setIsSubmitting(true);
        try {
            const orderNumber = option.orderNumber ?? option.label;
            const created = await createMemberComplaint(token, {
                category: "ORDER",
                subject: "Theo dõi tiến trình đơn hàng",
                content: `Đơn hàng ${orderNumber} được hệ thống cập nhật trạng thái Đã giao, nhưng tôi chưa nhận được hàng. Vui lòng kiểm tra và xác minh thông tin giao nhận giúp tôi.`,
                details: {
                    reference: option.value,
                    referenceLabel: option.label,
                    referenceStatus: option.status ?? "Đã giao hàng",
                    amount: option.totalAmount ?? option.amount ?? "",
                    occurredAt: option.occurredAt ?? "",
                    description: "Thành viên chọn theo dõi đơn hàng nhưng phản ánh chưa nhận được hàng dù hệ thống ghi nhận đã giao.",
                },
            });
            await loadComplaints();
            await openComplaint(created.id);
            setNotice("Đã mở hội thoại để Admin xác minh đơn hàng được ghi nhận đã giao.");
        } catch (createError) {
            setError(getErrorMessage(createError));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleOrderConfirmationResponse = async (content: string) => {
        if (!selectedComplaint || isComplaintClosed(selectedComplaint.status)) return;
        const token = getAccessToken("MEMBER");
        if (!token) {
            setError("Vui lòng đăng nhập lại tài khoản Member.");
            return;
        }
        setIsSubmitting(true);
        setError("");
        try {
            await sendMemberComplaintMessage(token, selectedComplaint.id, content);
            await openComplaint(selectedComplaint.id);
        } catch (sendError) {
            setError(getErrorMessage(sendError));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSendMessage = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!selectedComplaint) {
            return;
        }

        const token = getAccessToken("MEMBER");

        if (!token) {
            setError("Vui lòng đăng nhập lại tài khoản Member.");
            return;
        }

        if (isComplaintClosed(selectedComplaint.status)) {
            setError("Khiếu nại này đã kết thúc, không thể gửi thêm tin nhắn.");
            return;
        }

        if (!message.trim() && !attachment) {
            setError("Vui lòng nhập tin nhắn hoặc chọn tệp đính kèm.");
            return;
        }

        setIsSubmitting(true);
        setError("");
        setNotice("");

        try {
            if (attachment) {
                await sendMemberComplaintMessageWithAttachment(
                    token,
                    selectedComplaint.id,
                    message.trim(),
                    attachment,
                );
            } else {
                await sendMemberComplaintMessage(
                    token,
                    selectedComplaint.id,
                    message.trim(),
                );
            }

            setMessage("");
            setAttachment(null);

            const fileInput = document.getElementById(
                "member-complaint-attachment",
            ) as HTMLInputElement | null;

            if (fileInput) {
                fileInput.value = "";
            }

            const updated = await getMemberComplaintById(
                token,
                selectedComplaint.id,
            );

            setSelectedComplaint(updated);
            await loadComplaints();
            setNotice("Tin nhắn đã được gửi.");
        } catch (sendError) {
            setError(getErrorMessage(sendError));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDownloadAttachment = async (
        attachmentId: string,
        originalName: string,
    ) => {
        const token = getAccessToken("MEMBER");

        if (!token) {
            setError("Vui lòng đăng nhập lại tài khoản Member.");
            return;
        }

        setError("");

        try {
            const blob = await downloadMemberComplaintAttachment(
                token,
                attachmentId,
            );

            const objectUrl = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = objectUrl;
            link.download = originalName;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(objectUrl);
        } catch (downloadError) {
            setError(getErrorMessage(downloadError));
        }
    };

    const handleAttachmentChange = (
        event: ChangeEvent<HTMLInputElement>,
    ) => {
        setAttachment(event.target.files?.[0] ?? null);
    };

    const goToList = () => {
        setView("list");
        setSelectedComplaint(null);
        setError("");
        setNotice("");
        void loadComplaints();
    };

    const goToCreate = () => {
        setCategory("ORDER");
        setSubject("");
        setInitialContent("");
        setReference("");
        setAmount("");
        setOccurredAt("");
        setError("");
        setNotice("");
        setView("create");
    };

    const activeComplaints = complaints.filter(
        (complaint) => !isComplaintClosed(complaint.status),
    );
    const completedComplaints = complaints.filter(
        (complaint) => isComplaintClosed(complaint.status),
    );
    const conversationMessages = selectedComplaint?.messages ?? [];
    const recentMessageCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recentWindowMessages = conversationMessages.filter(
        (item) => new Date(item.createdAt).getTime() >= recentMessageCutoff,
    );
    const recentMessages = recentWindowMessages.slice(-20);
    const recentMessageIds = new Set(recentMessages.map((item) => item.id));
    const olderMessages = conversationMessages.filter(
        (item) => !recentMessageIds.has(item.id),
    );
    const selectedIsClosed = selectedComplaint
        ? isComplaintClosed(selectedComplaint.status)
        : false;
    const selectedReference = referenceOptions.find((option) => option.value === reference);
    const isOrderTracking = category === "ORDER" && subject === "Theo dõi tiến trình đơn hàng";
    const isOrderReceivingIssue = category === "ORDER" && subject === "Vấn đề khi nhận hàng";
    const isOrderInformationIssue = category === "ORDER" && subject === "Sai sót thông tin đơn hàng";
    const isOrderSupportForm = isOrderReceivingIssue || isOrderInformationIssue;
    const shouldUseReturnWorkflow = category === "RETURN";
    const displayedMessages = selectedIsClosed
        ? (showClosedHistory ? conversationMessages : [])
        : (showEarlierMessages ? conversationMessages : recentMessages);

    return (
        <div className="member-complaint-widget">
            {isOpen && (
                <section
                    className="member-complaint-panel"
                    aria-label="Trung tâm hỗ trợ khách hàng"
                >
                    <header className="member-complaint-header">
                        <div className="member-complaint-header-brand">
                            <span className="member-complaint-brand-mark">ID</span>

                            <div className="member-complaint-header-copy">
                                <span className="member-complaint-header-eyebrow">MEMBER CARE</span>
                                <h2>ICONDENIM SUPPORT</h2>
                                <p>Trung tâm hỗ trợ khách hàng</p>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="member-complaint-icon-button"
                            onClick={() => setIsOpen(false)}
                            aria-label="Ẩn cửa sổ hỗ trợ"
                            title="Ẩn cửa sổ hỗ trợ"
                        >
                            ×
                        </button>
                    </header>

                    <div className="member-complaint-toolbar">
                        {view !== "list" && (
                            <button
                                type="button"
                                className="member-complaint-back"
                                onClick={goToList}
                            >
                                ← Danh sách khiếu nại
                            </button>
                        )}

                        {view === "list" && (
                            <button
                                type="button"
                                className="member-complaint-primary-button"
                                onClick={goToCreate}
                            >
                                + Tạo khiếu nại
                            </button>
                        )}

                        {view === "list" && (
                            <button
                                type="button"
                                className="member-complaint-refresh"
                                onClick={() => void loadComplaints()}
                                disabled={isLoading}
                                title="Làm mới danh sách"
                            >
                                ↻
                            </button>
                        )}
                    </div>

                    {error && (
                        <div
                            className="member-complaint-alert member-complaint-alert-error"
                            role="alert"
                            aria-live="assertive"
                        >
                            {error}
                        </div>
                    )}

                    {notice && (
                        <div
                            className="member-complaint-alert member-complaint-alert-success"
                            role="status"
                            aria-live="polite"
                        >
                            {notice}
                        </div>
                    )}

                    <div className="member-complaint-body">
                        {view === "list" && (
                            <div className="member-complaint-list-view">
                                <div className="member-complaint-section-heading">
                                    <span className="member-complaint-eyebrow">SUPPORT OVERVIEW</span>
                                    <h3>Yêu cầu hỗ trợ</h3>
                                    <p>Theo dõi các yêu cầu bạn đã gửi đến IconDenim.</p>
                                </div>

                                {isLoading && complaints.length === 0 ? (
                                    <div className="member-complaint-empty">
                                        Đang tải danh sách...
                                    </div>
                                ) : complaints.length === 0 ? (
                                    <div className="member-complaint-empty">
                                        <span className="member-complaint-empty-icon">✳</span>
                                        <strong>Bạn chưa có khiếu nại nào</strong>
                                        <p>
                                            Nếu cần hỗ trợ về đơn hàng hoặc tài khoản, hãy tạo yêu
                                            cầu mới.
                                        </p>
                                        <button
                                            type="button"
                                            className="member-complaint-primary-button"
                                            onClick={goToCreate}
                                        >
                                            Tạo yêu cầu đầu tiên
                                        </button>
                                    </div>
                                ) : (
                                    <div className="member-complaint-ticket-groups">
                                        {activeComplaints.length > 0 && (
                                            <section className="member-complaint-ticket-group">
                                                <div className="member-complaint-group-heading">
                                                    <span>ĐANG TRAO ĐỔI</span>
                                                    <strong>{activeComplaints.length}</strong>
                                                </div>
                                                <div className="member-complaint-ticket-list">
                                                    {activeComplaints.map((complaint) => (
                                                        <button
                                                            type="button"
                                                            className="member-complaint-ticket"
                                                            key={complaint.id}
                                                            onClick={() => void openComplaint(complaint.id)}
                                                        >
                                                            <div className="member-complaint-ticket-top">
                                                                <span className="member-complaint-ticket-code">
                                                                    {complaint.ticketCode}
                                                                </span>
                                                                <span className={`member-complaint-status status-${complaint.status.toLowerCase()}`}>
                                                                    {STATUS_LABELS[complaint.status]}
                                                                </span>
                                                            </div>
                                                            <strong>{complaint.subject}</strong>
                                                            <span className="member-complaint-ticket-category">
                                                                {getCategoryLabel(complaint.category)}
                                                            </span>
                                                            <div className="member-complaint-ticket-bottom">
                                                                <span>Cập nhật {formatDate(complaint.updatedAt)}</span>
                                                                <span>{complaint._count.messages} tin nhắn&nbsp; →</span>
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            </section>
                                        )}

                                        {completedComplaints.length > 0 && (
                                            <details className="member-complaint-completed-group">
                                                <summary>
                                                    <span>
                                                        <strong>PHIẾU ĐÃ ĐÓNG</strong>
                                                        <small>Các yêu cầu cũ được lưu riêng, không gộp vào cuộc trò chuyện mới.</small>
                                                    </span>
                                                    <span className="member-complaint-completed-count">{completedComplaints.length}</span>
                                                </summary>
                                                <div className="member-complaint-ticket-list">
                                                    {completedComplaints.map((complaint) => (
                                                        <button
                                                            type="button"
                                                            className="member-complaint-ticket member-complaint-ticket-completed"
                                                            key={complaint.id}
                                                            onClick={() => void openComplaint(complaint.id)}
                                                        >
                                                            <div className="member-complaint-ticket-top">
                                                                <span className="member-complaint-ticket-code">
                                                                    {complaint.ticketCode}
                                                                </span>
                                                                <span className={`member-complaint-status status-${complaint.status.toLowerCase()}`}>
                                                                    {STATUS_LABELS[complaint.status]}
                                                                </span>
                                                            </div>
                                                            <strong>{complaint.subject}</strong>
                                                            <div className="member-complaint-ticket-bottom">
                                                                <span>Hoàn tất {formatDate(complaint.updatedAt)}</span>
                                                                <span>{complaint._count.messages} tin nhắn · Xem phiếu&nbsp; →</span>
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            </details>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {view === "create" && (
                            isOrderTracking ? (
                                <div className="member-complaint-order-tracking">
                                    <div className="member-complaint-section-heading">
                                        <span className="member-complaint-eyebrow">ORDER TRACKING</span>
                                        <h3>Chọn đơn hàng cần theo dõi</h3>
                                        <p>Hệ thống sẽ hiển thị trạng thái thực tế. Nếu đơn hàng được ghi nhận đã giao, chúng tôi sẽ mở hội thoại để Admin xác minh cùng bạn.</p>
                                    </div>
                                    {referencesLoading ? (
                                        <div className="member-complaint-order-feedback">Đang tải danh sách đơn hàng...</div>
                                    ) : referenceOptions.length === 0 ? (
                                        <div className="member-complaint-order-feedback">Bạn chưa có đơn hàng phù hợp để tra cứu.</div>
                                    ) : (
                                        <div className="member-complaint-order-list">
                                            {referenceOptions.map((option) => (
                                                <button
                                                    type="button"
                                                    key={option.value}
                                                    className={`member-complaint-order-option ${reference === option.value ? "is-selected" : ""}`}
                                                    onClick={() => void handleSelectOrderForTracking(option)}
                                                    disabled={isSubmitting}
                                                >
                                                    <span className="member-complaint-order-option-main">
                                                        <strong>{option.orderNumber ?? option.label}</strong>
                                                        <span>{option.itemsSummary || option.label}</span>
                                                    </span>
                                                    <span className={`member-complaint-order-status ${option.statusCode === "DELIVERED" ? "is-delivered" : ""}`}>
                                                        {option.status ?? "Đang cập nhật"}
                                                    </span>
                                                    {option.commissionReviewUntil && new Date(option.commissionReviewUntil).getTime() > Date.now() && <span className="member-complaint-review-lock-badge">🔒 Đang khóa</span>}
                                                    <small>{option.totalAmount ? `${Number(option.totalAmount).toLocaleString("vi-VN")} VNĐ` : ""}</small>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {selectedReference?.commissionReviewUntil && new Date(selectedReference.commissionReviewUntil).getTime() > Date.now() && <div className="member-complaint-review-lock-notice" role="status"><strong>🔒 Đơn hàng đang khóa duyệt hoa hồng</strong><span>Dự kiến mở khóa: {formatDate(selectedReference.commissionReviewUntil)}</span></div>}
                                    {selectedReference && selectedReference.statusCode !== "DELIVERED" && (
                                        <section className="member-complaint-order-current">
                                            <div className="member-complaint-order-current-heading">
                                                <div>
                                                    <span className="member-complaint-eyebrow">CURRENT STATUS</span>
                                                    <h4>{selectedReference.orderNumber}</h4>
                                                </div>
                                                <span className="member-complaint-order-status">{selectedReference.status}</span>
                                            </div>
                                            <p>{getOrderTrackingMessage(selectedReference.statusCode)}</p>
                                            <div className="member-complaint-order-meta">
                                                {selectedReference.itemsSummary && <span>{selectedReference.itemsSummary}</span>}
                                                {selectedReference.estimatedDeliveryAt && <span>Dự kiến giao: {formatDate(selectedReference.estimatedDeliveryAt)}</span>}
                                                <span>Đặt ngày: {selectedReference.occurredAt ? formatDate(selectedReference.occurredAt) : "—"}</span>
                                            </div>
                                            <p className="member-complaint-order-self-service">Bạn đã xem được tình trạng đơn hàng. Hiện tại chưa cần mở hội thoại hỗ trợ.</p>
                                        </section>
                                    )}
                                </div>
                            ) : shouldUseReturnWorkflow ? (
                                <div className="member-complaint-self-service-note">
                                    <strong>Yêu cầu đổi trả được thực hiện trong tài khoản thành viên</strong>
                                    <p>Để bắt đầu một yêu cầu đổi trả mới, bạn có thể sử dụng quy trình Đổi trả. Nếu đã có yêu cầu nhưng gặp vấn đề trong quá trình xử lý, hãy chọn chủ đề hỗ trợ phù hợp.</p>
                                    <a href="/member/returns">Đi đến mục Đổi trả →</a>
                                </div>
                            ) : (
                            <form
                                className="member-complaint-create-form"
                                onSubmit={handleCreateComplaint}
                            >
                                <div className="member-complaint-section-heading">
                                    <span className="member-complaint-eyebrow">NEW REQUEST</span>
                                    <h3>Gửi yêu cầu hỗ trợ</h3>
                                    <p>Mô tả rõ vấn đề để đội ngũ hỗ trợ xử lý nhanh hơn.</p>
                                </div>

                                <div className="member-complaint-form-field">
                                    <label htmlFor="member-complaint-category">
                                        Danh mục
                                    </label>
                                    <select
                                        id="member-complaint-category"
                                        value={category}
                                        onChange={(event) => {
                                            setCategory(event.target.value as ComplaintCategory);
                                            setSubject("");
                                            setInitialContent("");
                                            setReference("");
                                            setAmount("");
                                            setOccurredAt("");
                                            setOrderIssueType("");
                                            setOrderIssueItem("");
                                            setOrderIssueExpected("");
                                            setOrderIssueActual("");
                                        }}
                                        disabled={isSubmitting}
                                        required
                                    >
                                        {CATEGORY_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="member-complaint-field-hint">
                                        Chọn nhóm vấn đề gần nhất với yêu cầu của bạn.
                                    </span>
                                </div>

                                <div className="member-complaint-form-field">
                                    <div className="member-complaint-field-heading">
                                        <label htmlFor="member-complaint-subject">
                                            Tiêu đề yêu cầu
                                        </label>
                                        <span>Chọn 1 trong 3 chủ đề</span>
                                    </div>
                                    <select
                                        id="member-complaint-subject"
                                        value={subject}
                                        onChange={(event) => {
                                            setSubject(event.target.value);
                                            setInitialContent(getDefaultComplaintContent(event.target.value));
                                            setReference("");
                                            setOrderIssueType("");
                                            setOrderIssueItem("");
                                            setOrderIssueExpected("");
                                            setOrderIssueActual("");
                                        }}
                                        disabled={isSubmitting}
                                        required
                                    >
                                        <option value="">Chọn chủ đề phù hợp</option>
                                        {SUBJECT_SUGGESTIONS[category].map((suggestion) => (
                                            <option key={suggestion} value={suggestion}>{suggestion}</option>
                                        ))}
                                    </select>
                                </div>

                                {isOrderSupportForm && (
                                    <section className="member-complaint-order-issue">
                                        <div className="member-complaint-section-heading">
                                            <span className="member-complaint-eyebrow">ORDER ISSUE DETAILS</span>
                                            <h3>{isOrderReceivingIssue ? "Bạn gặp vấn đề gì khi nhận hàng?" : "Thông tin nào trên đơn hàng chưa chính xác?"}</h3>
                                            <p>{isOrderReceivingIssue
                                                ? "Chọn đúng đơn đã được ghi nhận giao thành công, sau đó cho chúng tôi biết tình trạng thực tế."
                                                : "Chọn đơn hàng và chỉ rõ trường thông tin sai để Admin đối chiếu với dữ liệu đặt hàng."}</p>
                                        </div>
                                        <div className="member-complaint-form-field">
                                            <label htmlFor="member-order-issue-reference">Đơn hàng cần hỗ trợ</label>
                                            <select id="member-order-issue-reference" value={reference} onChange={(event) => setReference(event.target.value)} disabled={isSubmitting || referencesLoading} required>
                                                <option value="">{referencesLoading ? "Đang tải đơn hàng..." : "Chọn đơn hàng"}</option>
                                                {referenceOptions.map((option) => <option key={option.value} value={option.value}>{option.commissionReviewUntil && new Date(option.commissionReviewUntil).getTime() > Date.now() ? "🔒 " : ""}{option.label}{option.commissionReviewUntil && new Date(option.commissionReviewUntil).getTime() > Date.now() ? " · Đang khóa duyệt hoa hồng" : ""}</option>)}
                                            </select>
                                            <span className="member-complaint-field-hint">
                                                {isOrderReceivingIssue ? "Chỉ hiển thị đơn hàng có trạng thái Đã giao." : "Chọn đơn hàng có thông tin cần kiểm tra hoặc điều chỉnh."}
                                            </span>
                                        </div>
                                        {selectedReference?.commissionReviewUntil && new Date(selectedReference.commissionReviewUntil).getTime() > Date.now() && <div className="member-complaint-review-lock-notice" role="status"><strong>🔒 Đơn hàng đang khóa duyệt hoa hồng</strong><span>Dự kiến mở khóa: {formatDate(selectedReference.commissionReviewUntil)}</span></div>}
                                        {selectedReference && (
                                            <div className="member-complaint-order-current">
                                                <div className="member-complaint-order-current-heading">
                                                    <strong>{selectedReference.orderNumber}</strong>
                                                    <span className={`member-complaint-order-status ${selectedReference.statusCode === "DELIVERED" ? "is-delivered" : ""}`}>{selectedReference.status}</span>
                                                </div>
                                                <p>{selectedReference.itemsSummary || "Không có thông tin sản phẩm."}</p>
                                                <div className="member-complaint-order-meta">
                                                    <span>Giá trị: {Number(selectedReference.totalAmount ?? selectedReference.amount ?? 0).toLocaleString("vi-VN")} VNĐ</span>
                                                    <span>Ngày đặt: {selectedReference.occurredAt ? formatDate(selectedReference.occurredAt) : "—"}</span>
                                                </div>
                                            </div>
                                        )}
                                        <div className="member-complaint-form-field">
                                            <label htmlFor="member-order-issue-type">{isOrderReceivingIssue ? "Tình trạng gặp phải" : "Trường thông tin bị sai"}</label>
                                            <select id="member-order-issue-type" value={orderIssueType} onChange={(event) => setOrderIssueType(event.target.value)} required>
                                                <option value="">Chọn vấn đề cụ thể</option>
                                                {(isOrderReceivingIssue
                                                    ? ["Chưa nhận được hàng dù hệ thống báo đã giao", "Đã nhận nhưng thiếu sản phẩm", "Nhận nhầm sản phẩm / sai phân loại", "Sản phẩm bị hư hỏng khi nhận", "Kiện hàng có dấu hiệu bị mở / thất lạc phụ kiện", "Khác"]
                                                    : ["Tên người nhận", "Số điện thoại nhận hàng", "Địa chỉ giao hàng", "Sản phẩm / phân loại / số lượng", "Giá trị đơn hàng / phí vận chuyển", "Phương thức thanh toán", "Khác"]
                                                ).map((item) => <option key={item} value={item}>{item}</option>)}
                                            </select>
                                        </div>
                                        {isOrderReceivingIssue && (
                                            <div className="member-complaint-form-field">
                                                <label htmlFor="member-order-issue-item">Sản phẩm liên quan (nếu có)</label>
                                                <input id="member-order-issue-item" value={orderIssueItem} onChange={(event) => setOrderIssueItem(event.target.value)} maxLength={250} placeholder="Tên sản phẩm / phân loại gặp vấn đề" />
                                            </div>
                                        )}
                                        {isOrderInformationIssue && (
                                            <div className="member-complaint-order-issue-grid">
                                                <div className="member-complaint-form-field">
                                                    <label htmlFor="member-order-issue-expected">Thông tin đang hiển thị</label>
                                                    <input id="member-order-issue-expected" value={orderIssueExpected} onChange={(event) => setOrderIssueExpected(event.target.value)} maxLength={500} placeholder="Ví dụ: Số điện thoại 09xxxx..." required />
                                                </div>
                                                <div className="member-complaint-form-field">
                                                    <label htmlFor="member-order-issue-actual">Thông tin chính xác</label>
                                                    <input id="member-order-issue-actual" value={orderIssueActual} onChange={(event) => setOrderIssueActual(event.target.value)} maxLength={500} placeholder="Nhập thông tin cần đối chiếu" required />
                                                </div>
                                            </div>
                                        )}
                                    </section>
                                )}

                                {category !== "REF" && (
                                <div className="member-complaint-context-card">
                                    <strong>Thông tin nghiệp vụ liên quan</strong>
                                    <p>Chọn giao dịch hoặc hồ sơ liên quan để hệ thống tự hiển thị thông tin dễ nhận biết. Bạn không cần nhập mã nội bộ.</p>
                                    {!isOrderSupportForm && <div className="member-complaint-form-field">
                                        <label htmlFor="member-complaint-reference">
                                            {category === "ORDER" ? "Đơn hàng liên quan (nếu có)" :
                                             category === "PAYMENT" ? "Lệnh thanh toán / nạp tiền (nếu có)" :
                                             category === "WALLET" ? "Giao dịch ví (nếu có)" :
                                             category === "WITHDRAWAL" ? "Yêu cầu rút tiền (nếu có)" :
                                             category === "COMMISSION" ? "Khoản hoa hồng (nếu có)" :
                                             "Mã tham chiếu (nếu có)"}
                                        </label>
                                        <select
                                            id="member-complaint-reference"
                                            value={reference}
                                            onChange={(event) => {
                                                const selected = referenceOptions.find((option) => option.value === event.target.value);
                                                setReference(event.target.value);
                                                setAmount(selected?.amount ?? "");
                                                if (!selected?.occurredAt) setOccurredAt("");
                                                if (selected?.occurredAt) {
                                                    const date = new Date(selected.occurredAt);
                                                    if (!Number.isNaN(date.getTime())) {
                                                        const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
                                                        setOccurredAt(local.toISOString().slice(0, 16));
                                                    }
                                                }
                                            }}
                                            disabled={isSubmitting || referencesLoading || referenceOptions.length === 0}
                                        >
                                            <option value="">{referencesLoading ? "Đang tải dữ liệu..." : "Không liên kết giao dịch cụ thể"}</option>
                                            {referenceOptions.map((option) => (
                                                <option key={option.value} value={option.value}>{option.label}</option>
                                            ))}
                                        </select>
                                        <span className="member-complaint-field-hint">
                                            {referenceOptions.length > 0
                                                ? "Danh sách chỉ hiển thị dữ liệu thuộc tài khoản của bạn."
                                                : "Không tìm thấy giao dịch liên quan trong danh mục này; bạn vẫn có thể gửi yêu cầu và mô tả chi tiết."}
                                        </span>
                                    </div>}
                                                                        {reference && (
                                        <div className="member-complaint-reference-summary">
                                            <span>Thông tin đã chọn</span>
                                            <strong>{referenceOptions.find((option) => option.value === reference)?.label}</strong>
                                            {amount && <small>Số tiền liên quan: {Number(amount).toLocaleString("vi-VN")} VNĐ</small>}
                                            {occurredAt && <small>Thời gian: {formatDate(occurredAt)}</small>}
                                            {selectedReference?.status && <small>Trạng thái: {selectedReference.status}</small>}
                                        </div>
                                    )}
                                </div>

                                )}
                                <div className="member-complaint-form-field">
                                    <div className="member-complaint-field-heading">
                                        <label htmlFor="member-complaint-content">
                                            Nội dung chi tiết
                                        </label>
                                        <span>{initialContent.length}/5000</span>
                                    </div>
                                    <textarea
                                        id="member-complaint-content"
                                        value={initialContent}
                                        onChange={(event) => setInitialContent(event.target.value)}
                                        placeholder="Mô tả tình huống, thời điểm phát sinh và thông tin liên quan để chúng tôi hỗ trợ chính xác hơn..."
                                        rows={6}
                                        maxLength={5000}
                                        disabled={isSubmitting}
                                        required
                                    />
                                    <span className="member-complaint-field-hint">
                                        Không chia sẻ mật khẩu hoặc mã xác thực. Bạn có thể bổ sung ảnh hoặc tài liệu trong cuộc trao đổi sau khi tạo phiếu.
                                    </span>
                                </div>

                                <div className="member-complaint-form-footer">
                                    <span>Thông tin được gửi riêng đến bộ phận hỗ trợ.</span>

                                    <button
                                        type="submit"
                                        className="member-complaint-primary-button"
                                        disabled={isSubmitting}
                                    >
                                        {isSubmitting ? "Đang gửi..." : "Gửi yêu cầu hỗ trợ"}
                                    </button>
                                </div>
                            </form>
                            )
                        )}

                        {view === "detail" && selectedComplaint && (
                            <div className="member-complaint-detail-view">
                                <div className="member-complaint-detail-heading">
                                    <span className="member-complaint-ticket-code">
                                        {selectedComplaint.ticketCode}
                                    </span>

                                    <span
                                        className={`member-complaint-status status-${selectedComplaint.status.toLowerCase()}`}
                                    >
                                        {STATUS_LABELS[selectedComplaint.status]}
                                    </span>

                                    <h3>{selectedComplaint.subject}</h3>

                                    <p>
                                        {getCategoryLabel(selectedComplaint.category)} · Tạo lúc{" "}
                                        {formatDate(selectedComplaint.createdAt)}
                                    </p>
                                </div>

                                {selectedComplaint.category === "ORDER" && selectedComplaint.details?.commissionReviewUntil && new Date(selectedComplaint.details.commissionReviewUntil).getTime() > Date.now() && (
                                    <div className="member-complaint-review-lock-notice" role="status">
                                        <strong>🔒 Đơn hàng liên quan đang khóa duyệt hoa hồng</strong>
                                        <span>Dự kiến mở khóa: {formatDate(selectedComplaint.details.commissionReviewUntil)}</span>
                                        <small>Một số thao tác liên quan đến đơn hàng, bao gồm yêu cầu trả hàng và cập nhật trạng thái, tạm thời bị giới hạn.</small>
                                    </div>
                                )}
                                {selectedComplaint.resolutionReason && !(selectedComplaint.category !== "RETURN" && selectedComplaint.histories.some((history) => ["ORDER_RESOLUTION_RECORDED", "BUSINESS_RESOLUTION_RECORDED"].includes(history.action))) && (
                                    <div className="member-complaint-resolution">
                                        <strong>Thông tin xử lý</strong>
                                        <p>{selectedComplaint.resolutionReason}</p>
                                    </div>
                                )}

                                {selectedComplaint.category !== "RETURN" && [...selectedComplaint.histories].filter((history) => ["ORDER_RESOLUTION_RECORDED", "BUSINESS_RESOLUTION_RECORDED"].includes(history.action)).reverse().map((history, index) => {
                                    const resolution = parseOrderResolutionRecord(history.newValue);
                                    if (!resolution) return null;
                                    return (
                                        <div className="member-complaint-order-resolution" key={history.createdAt + "-" + index}>
                                            <div className="member-complaint-order-resolution-top">
                                                <strong>Kết quả xử lý nghiệp vụ</strong>
                                                <span className={resolution.executionStatus === "COMPLETED" ? "completed" : "pending"}>{resolution.executionStatus === "COMPLETED" ? "Đã hoàn tất" : "Đang tiếp tục xử lý"}</span>
                                            </div>
                                            <b>{resolution.outcomeLabel}</b>
                                            <p>{resolution.resultSummary}</p>
                                            {resolution.memberMessage && !conversationMessages.some((message) => message.content === resolution.memberMessage) && <div className="member-complaint-order-resolution-message">{resolution.memberMessage}</div>}
                                            <small>Cập nhật {formatDate(history.createdAt)}</small>
                                        </div>
                                    );
                                })}

                                <div className="member-complaint-conversation-label">
                                    <span className="member-complaint-eyebrow">TRAO ĐỔI CỦA PHIẾU NÀY</span>
                                    <span>{conversationMessages.length} tin nhắn</span>
                                </div>

                                {selectedIsClosed && !showClosedHistory ? (
                                    <button
                                        type="button"
                                        className="member-complaint-history-toggle member-complaint-history-completed"
                                        onClick={() => setShowClosedHistory(true)}
                                    >
                                        <span className="member-complaint-history-icon">✓</span>
                                        <span>
                                            <strong>{selectedComplaint.status === "RESOLVED" ? "Phiếu đã hoàn thành" : "Phiếu đã đóng"}</strong>
                                            <small>{conversationMessages.length} tin nhắn được lưu trong hồ sơ này. Nhấn để xem lại lịch sử.</small>
                                        </span>
                                        <span aria-hidden="true">＋</span>
                                    </button>
                                ) : (
                                    <>
                                        {!selectedIsClosed && olderMessages.length > 0 && !showEarlierMessages && (
                                            <button
                                                type="button"
                                                className="member-complaint-history-toggle"
                                                onClick={() => setShowEarlierMessages(true)}
                                            >
                                                <span className="member-complaint-history-icon">↟</span>
                                                <span>
                                                    <strong>Xem {olderMessages.length} tin nhắn cũ</strong>
                                                    <small>Lịch sử trước đó được thu gọn để cuộc trò chuyện gọn hơn.</small>
                                                </span>
                                                <span aria-hidden="true">＋</span>
                                            </button>
                                        )}

                                        {selectedIsClosed && showClosedHistory && (
                                            <button
                                                type="button"
                                                className="member-complaint-history-collapse"
                                                onClick={() => setShowClosedHistory(false)}
                                            >
                                                Thu gọn lịch sử phiếu
                                            </button>
                                        )}

                                        <div className="member-complaint-messages" aria-live="polite">
                                            {conversationMessages.length === 0 ? (
                                                <div className="member-complaint-empty">
                                                    Chưa có tin nhắn trao đổi.
                                                </div>
                                            ) : (
                                                displayedMessages.map((item) => {
                                                    const isMemberMessage = item.senderType === "ACCOUNT";
                                                    return (
                                                        <article
                                                            className={`member-complaint-message ${isMemberMessage ? "message-member" : "message-support"}`}
                                                            key={item.id}
                                                        >
                                                            <div className="member-complaint-message-meta">
                                                                <strong>{isMemberMessage ? "Bạn" : "Đội ngũ IconDenim"}</strong>
                                                                <time>{formatDate(item.createdAt)}</time>
                                                            </div>
                                                            {item.content === ORDER_CONFIRMATION_MESSAGE ? (
                                                                <div className="member-complaint-order-confirmation">
                                                                    <strong>Vui lòng xác nhận thông tin đơn hàng</strong>
                                                                    <p>Đơn hàng: {selectedComplaint.details?.orderNumber ?? selectedComplaint.details?.referenceLabel ?? "—"}</p>
                                                                    <p>Trạng thái hệ thống: {selectedComplaint.details?.referenceStatus ?? "Đang cập nhật"}</p>
                                                                    {selectedComplaint.details?.orderItemsSummary && <p>Sản phẩm: {selectedComplaint.details.orderItemsSummary}</p>}
                                                                    {selectedComplaint.details?.amount && <p>Giá trị đơn hàng: {Number(selectedComplaint.details.amount).toLocaleString("vi-VN")} VNĐ</p>}
                                                                    <div className="member-complaint-order-confirmation-actions">
                                                                        <button type="button" disabled={isSubmitting || selectedIsClosed} onClick={() => void handleOrderConfirmationResponse("Tôi xác nhận thông tin đơn hàng hiển thị là chính xác.")}>Thông tin chính xác</button>
                                                                        <button type="button" disabled={isSubmitting || selectedIsClosed} onClick={() => void handleOrderConfirmationResponse("Tôi vẫn chưa nhận được đơn hàng. Vui lòng tiếp tục xác minh.")}>Tôi vẫn chưa nhận được hàng</button>
                                                                    </div>
                                                                </div>
                                                            ) : item.content && <p>{item.content}</p>}
                                                            {item.attachments && item.attachments.length > 0 && (
                                                                <div className="member-complaint-attachments">
                                                                    {item.attachments.map((file) => (
                                                                        <button
                                                                            type="button"
                                                                            key={file.id}
                                                                            className="member-complaint-attachment"
                                                                            onClick={() => void handleDownloadAttachment(file.id, file.originalName)}
                                                                        >
                                                                            <span aria-hidden="true">
                                                                                {file.mimeType.startsWith("image/") ? "▧" : "↧"}
                                                                            </span>
                                                                            <span className="member-complaint-attachment-info">
                                                                                <strong>{file.originalName}</strong>
                                                                                <small>{formatFileSize(file.sizeBytes)} · Tải xuống</small>
                                                                            </span>
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </article>
                                                    );
                                                })
                                            )}
                                        </div>

                                        {!selectedIsClosed && showEarlierMessages && olderMessages.length > 0 && (
                                            <button
                                                type="button"
                                                className="member-complaint-history-collapse"
                                                onClick={() => setShowEarlierMessages(false)}
                                            >
                                                Thu gọn tin nhắn cũ
                                            </button>
                                        )}
                                    </>
                                )}

                                {isComplaintClosed(selectedComplaint.status) ? (
                                    <div className="member-complaint-closed-notice">
                                        Yêu cầu này đã kết thúc. Bạn không thể gửi thêm tin nhắn
                                        trong cuộc trao đổi này.
                                    </div>
                                ) : (
                                    <form
                                        className="member-complaint-message-form"
                                        onSubmit={handleSendMessage}
                                    >
                                        <textarea
                                            value={message}
                                            onChange={(event) => setMessage(event.target.value)}
                                            placeholder="Nhập nội dung trao đổi..."
                                            rows={3}
                                            maxLength={5000}
                                            disabled={isSubmitting}
                                            aria-label="Nội dung tin nhắn"
                                        />

                                        {attachment && (
                                            <div className="member-complaint-selected-file">
                                                <span>{attachment.name}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setAttachment(null)}
                                                    disabled={isSubmitting}
                                                    aria-label="Bỏ tệp đính kèm"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        )}

                                        <div className="member-complaint-message-actions">
                                            <label
                                                className="member-complaint-attach-button"
                                                htmlFor="member-complaint-attachment"
                                                title="Đính kèm một tệp"
                                            >
                                                + Đính kèm
                                            </label>

                                            <input
                                                id="member-complaint-attachment"
                                                type="file"
                                                onChange={handleAttachmentChange}
                                                disabled={isSubmitting}
                                                className="member-complaint-file-input"
                                            />

                                            <button
                                                type="submit"
                                                className="member-complaint-primary-button"
                                                disabled={
                                                    isSubmitting ||
                                                    (!message.trim() && !attachment)
                                                }
                                            >
                                                {isSubmitting ? "Đang gửi..." : "Gửi tin nhắn"}
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        )}
                    </div>

                    <footer className="member-complaint-footer">
                        <span>ICONDENIM</span>
                        <span>Hỗ trợ khách hàng</span>
                    </footer>
                </section>
            )}

            <button
                type="button"
                className={`member-complaint-launcher ${isOpen ? "launcher-open" : ""
                    }`}
                onClick={() => {
                    setIsOpen((current) => !current);
                    setError("");
                    setNotice("");
                }}
                aria-label={isOpen ? "Ẩn hỗ trợ" : "Mở hỗ trợ khách hàng"}
                aria-expanded={isOpen}
            >
                {isOpen ? (
                    <span className="member-complaint-launcher-close">×</span>
                ) : (
                    <>
                        <svg
                            viewBox="0 0 24 24"
                            width="25"
                            height="25"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path
                                d="M4 5.75A2.75 2.75 0 0 1 6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v7.5A2.75 2.75 0 0 1 17.25 16H10l-5.5 4v-4.5A2.7 2.7 0 0 1 4 13.75z"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                            <path
                                d="M8 8h8M8 11.5h5"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                            />
                        </svg>
                        <span className="member-complaint-launcher-label">Hỗ trợ</span>
                    </>
                )}
            </button>
        </div>
    );
}