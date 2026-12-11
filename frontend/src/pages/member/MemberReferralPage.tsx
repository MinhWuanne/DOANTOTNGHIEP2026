import { useEffect, useMemo, useState } from "react";
import { getMemberReferralDashboard, type MemberReferralDashboard } from "../../services/api/member-referral.api";
import "./MemberReferralPage.css";

type Props = { referralCode: string };

function formatVnd(value: number) {
  return `${Number(value || 0).toLocaleString("vi-VN")} ₫`;
}

function formatDate(value: string | null) {
  if (!value) return "Chưa phát sinh";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("vi-VN");
}

export default function MemberReferralPage({ referralCode }: Props) {
  const [dashboard, setDashboard] = useState<MemberReferralDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const referralLink = useMemo(() => {
    if (!referralCode || typeof window === "undefined") return "";
    return `${window.location.origin}/register?affiliateCode=${encodeURIComponent(referralCode)}`;
  }, [referralCode]);

  useEffect(() => {
    let active = true;
    getMemberReferralDashboard()
      .then((data) => { if (active) setDashboard(data); })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "Không thể tải dữ liệu giới thiệu.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function copyValue(value: string, label: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setFeedback(`Đã sao chép ${label}.`);
    } catch {
      setFeedback("Trình duyệt không cho phép sao chép tự động. Hãy chọn và sao chép nội dung thủ công.");
    }
  }

  const summary = dashboard?.summary;

  return (
    <div className="member-referral-v2">
      <header className="member-referral-v2-heading">
        <div>
          <p className="member-eyebrow">ICON DENIM / MEMBER REFERRAL</p>
          <h2>Phát triển cộng đồng của bạn</h2>
          <p>Chia sẻ mã giới thiệu, theo dõi thành viên đăng ký và hoạt động mua sắm phát sinh từ lời mời của bạn.</p>
        </div>
        <span className="member-referral-v2-mark" aria-hidden="true">↗</span>
      </header>

      <section className="member-referral-v2-share">
        <div className="member-referral-v2-share-copy">
          <p className="member-referral-v2-overline">YOUR PERSONAL INVITE</p>
          <h3>Mỗi lời giới thiệu mở ra một kết nối mới.</h3>
          <p>Mã và liên kết được gắn với tài khoản của bạn. Người đăng ký qua liên kết sẽ được ghi nhận vào tuyến giới thiệu tương ứng.</p>
        </div>
        <div className="member-referral-v2-code-panel">
          <span>MÃ GIỚI THIỆU CỦA BẠN</span>
          <strong>{referralCode || "Chưa có mã"}</strong>
          <button type="button" disabled={!referralCode} onClick={() => void copyValue(referralCode, "mã giới thiệu")}>Sao chép mã</button>
        </div>
        <div className="member-referral-v2-link-row">
          <div>
            <span>LIÊN KẾT ĐĂNG KÝ</span>
            <input value={referralLink} readOnly aria-label="Liên kết giới thiệu" placeholder="Liên kết sẽ xuất hiện khi có mã giới thiệu" />
          </div>
          <button type="button" disabled={!referralLink} onClick={() => void copyValue(referralLink, "liên kết giới thiệu")}>Sao chép liên kết</button>
        </div>
        {feedback && <p className="member-referral-v2-feedback" role="status">{feedback}</p>}
      </section>

      <section className="member-referral-v2-overview">
        <div className="member-referral-v2-section-heading">
          <div><p className="member-eyebrow">REFERRAL PERFORMANCE</p><h3>Hiệu quả giới thiệu</h3></div>
          <span>Dữ liệu cập nhật trực tiếp</span>
        </div>

        {loading ? (
          <div className="member-referral-v2-state">Đang tải dữ liệu giới thiệu…</div>
        ) : error ? (
          <div className="member-referral-v2-state is-error">
            <strong>Không thể tải thống kê</strong>
            <p>{error}</p>
            <button type="button" onClick={() => window.location.reload()}>Tải lại trang</button>
          </div>
        ) : (
          <div className="member-referral-v2-metrics">
            <article><span>Thành viên được giới thiệu</span><strong>{summary?.totalMembers ?? 0}</strong><small>{summary?.activeMembers ?? 0} tài khoản đang hoạt động</small></article>
            <article><span>Tổng đơn hàng</span><strong>{summary?.totalOrders ?? 0}</strong><small>{summary?.paidOrders ?? 0} đơn đã thanh toán hợp lệ</small></article>
            <article><span>Doanh thu đã thanh toán</span><strong>{formatVnd(summary?.paidRevenue ?? 0)}</strong><small>Không tính đơn đã hủy hoặc hoàn trả</small></article>
          </div>
        )}
      </section>

      <section className="member-referral-v2-members">
        <div className="member-referral-v2-section-heading">
          <div><p className="member-eyebrow">YOUR NETWORK</p><h3>Danh sách thành viên giới thiệu</h3></div>
          <span>{dashboard?.members.length ?? 0} thành viên</span>
        </div>
        {loading ? <div className="member-referral-v2-state">Đang tải danh sách…</div> : error ? null : !dashboard?.members.length ? (
          <div className="member-referral-v2-empty">
            <span aria-hidden="true">♧</span>
            <strong>Hành trình giới thiệu bắt đầu từ đây</strong>
            <p>Bạn chưa có thành viên đăng ký qua mã của mình. Hãy chia sẻ liên kết để bắt đầu xây dựng mạng lưới.</p>
          </div>
        ) : (
          <div className="member-referral-v2-table-wrap">
            <table className="member-referral-v2-table">
              <thead><tr><th>Thành viên</th><th>Ngày tham gia</th><th>Đơn hàng</th><th>Đơn đã thanh toán</th><th>Doanh thu</th></tr></thead>
              <tbody>
                {dashboard.members.map((member) => (
                  <tr key={member.accountId}>
                    <td><strong>{member.fullName}</strong><small className={member.status === "ACTIVE" ? "is-active" : "is-inactive"}>{member.status === "ACTIVE" ? "Đang hoạt động" : "Không hoạt động"}</small></td>
                    <td>{formatDate(member.joinedAt)}</td>
                    <td>{member.orderCount}</td>
                    <td>{member.paidOrderCount}</td>
                    <td>{formatVnd(member.paidRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
