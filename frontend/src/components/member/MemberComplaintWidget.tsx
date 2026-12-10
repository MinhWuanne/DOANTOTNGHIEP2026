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
        { value: "REF", label: "Giới thiệu thành viên" },
        { value: "FEEDBACK", label: "Góp ý dịch vụ" },
        { value: "OTHER", label: "Vấn đề khác" },
    ];

const SUBJECT_SUGGESTIONS: Record<ComplaintCategory, string[]> = {
    ORDER: ["Kiểm tra tình trạng đơn hàng", "Đơn hàng chưa được cập nhật", "Tôi muốn thay đổi thông tin đơn hàng"],
    PAYMENT: ["Xác nhận thanh toán", "Thanh toán thành công nhưng chưa cập nhật", "Tôi gặp lỗi khi thanh toán"],
    RETURN: ["Yêu cầu đổi sản phẩm", "Yêu cầu trả hàng / hoàn tiền", "Sản phẩm nhận được bị lỗi"],
    WALLET: ["Kiểm tra số dư ví", "Giao dịch ví chưa được cập nhật", "Tôi gặp vấn đề khi sử dụng ví"],
    COMMISSION: ["Kiểm tra hoa hồng", "Hoa hồng chưa được ghi nhận", "Đối soát khoản hoa hồng"],
    WITHDRAWAL: ["Kiểm tra yêu cầu rút tiền", "Tôi chưa nhận được tiền rút", "Gặp lỗi khi tạo yêu cầu rút tiền"],
    ACCOUNT: ["Không thể đăng nhập tài khoản", "Cập nhật thông tin tài khoản", "Tôi cần hỗ trợ bảo mật tài khoản"],
    REF: ["Kiểm tra liên kết giới thiệu", "Thành viên được giới thiệu chưa ghi nhận", "Hỗ trợ mã giới thiệu"],
    FEEDBACK: ["Góp ý về trải nghiệm mua sắm", "Đề xuất cải thiện dịch vụ", "Phản hồi về chất lượng sản phẩm"],
    OTHER: ["Tôi cần tư vấn thêm", "Vấn đề khác cần hỗ trợ"],
};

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
    };

    return messages[error.message] ?? error.message;
}

function isComplaintClosed(status: ComplaintStatus): boolean {
    return status === "RESOLVED" || status === "REJECTED";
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
    const [requestedResolution, setRequestedResolution] = useState("");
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
        void getMemberComplaintReferences(token, category)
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
    }, [isOpen, view, category]);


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
            setError("Vui lòng nhập tiêu đề và nội dung khiếu nại.");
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
                details: { reference, referenceLabel: referenceOptions.find((option) => option.value === reference)?.label ?? "", amount, occurredAt, requestedResolution, description: initialContent.trim() },
            });

            setSubject("");
            setInitialContent("");
            setReference("");
            setAmount("");
            setOccurredAt("");
            setRequestedResolution("");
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
        setRequestedResolution("");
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
                                            setReference("");
                                            setAmount("");
                                            setOccurredAt("");
                                            setRequestedResolution("");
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
                                        <span>Chọn nhanh hoặc tự nhập</span>
                                    </div>
                                    <div className="member-complaint-subject-suggestions">
                                        {SUBJECT_SUGGESTIONS[category].map((suggestion) => (
                                            <button
                                                key={suggestion}
                                                type="button"
                                                className={subject === suggestion ? "is-selected" : ""}
                                                onClick={() => setSubject(suggestion)}
                                                disabled={isSubmitting}
                                            >
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                    <input
                                        id="member-complaint-subject"
                                        value={subject}
                                        onChange={(event) => setSubject(event.target.value)}
                                        placeholder="Hoặc nhập tiêu đề riêng của bạn..."
                                        maxLength={200}
                                        disabled={isSubmitting}
                                        required
                                    />
                                </div>

                                <div className="member-complaint-context-card">
                                    <strong>Thông tin nghiệp vụ liên quan</strong>
                                    <p>Thông tin này giúp Admin xác định đúng giao dịch hoặc yêu cầu. Chỉ nhập mã tham chiếu, không nhập mật khẩu hay OTP.</p>
                                    <div className="member-complaint-form-field">
                                        <label htmlFor="member-complaint-reference">
                                            {category === "ORDER" ? "Đơn hàng liên quan (nếu có)" :
                                             category === "PAYMENT" ? "Lệnh thanh toán / nạp tiền (nếu có)" :
                                             category === "RETURN" ? "Yêu cầu đổi trả (nếu có)" :
                                             category === "WALLET" ? "Giao dịch ví (nếu có)" :
                                             category === "WITHDRAWAL" ? "Yêu cầu rút tiền (nếu có)" :
                                             category === "COMMISSION" ? "Khoản hoa hồng (nếu có)" :
                                             category === "REF" ? "Hồ sơ giới thiệu (nếu có)" : "Mã tham chiếu (nếu có)"}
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
                                    </div>
                                    {(category === "PAYMENT" || category === "WALLET" || category === "WITHDRAWAL" || category === "COMMISSION") && (
                                        <div className="member-complaint-form-field">
                                            <label htmlFor="member-complaint-amount">Số tiền liên quan (VNĐ)</label>
                                            <input id="member-complaint-amount" value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" maxLength={30} placeholder="Ví dụ: 500000" disabled={isSubmitting} />
                                        </div>
                                    )}
                                    {(category === "PAYMENT" || category === "WALLET" || category === "WITHDRAWAL") && (
                                        <div className="member-complaint-form-field">
                                            <label htmlFor="member-complaint-occurred-at">Thời điểm phát sinh</label>
                                            <input id="member-complaint-occurred-at" type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} disabled={isSubmitting} />
                                        </div>
                                    )}
                                    <div className="member-complaint-form-field">
                                        <label htmlFor="member-complaint-resolution">Mong muốn được hỗ trợ</label>
                                        <select id="member-complaint-resolution" value={requestedResolution} onChange={(event) => setRequestedResolution(event.target.value)} disabled={isSubmitting}>
                                            <option value="">Chọn nếu phù hợp</option>
                                            <option value="Kiểm tra và giải thích">Kiểm tra và giải thích</option>
                                            <option value="Cập nhật trạng thái">Cập nhật trạng thái</option>
                                            <option value="Hoàn tiền / điều chỉnh">Hoàn tiền / điều chỉnh</option>
                                            <option value="Hỗ trợ khắc phục">Hỗ trợ khắc phục</option>
                                            <option value="Góp ý / đề xuất">Góp ý / đề xuất</option>
                                        </select>
                                    </div>
                                </div>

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
                                        {isSubmitting ? "Đang gửi..." : "Gửi khiếu nại"}
                                    </button>
                                </div>
                            </form>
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

                                {selectedComplaint.resolutionReason && (
                                    <div className="member-complaint-resolution">
                                        <strong>Thông tin xử lý</strong>
                                        <p>{selectedComplaint.resolutionReason}</p>
                                    </div>
                                )}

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
                                                            {item.content && <p>{item.content}</p>}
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