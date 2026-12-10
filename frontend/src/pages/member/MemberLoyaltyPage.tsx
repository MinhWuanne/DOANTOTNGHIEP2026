import { useEffect, useState } from "react";
import { getMemberLoyalty, type MemberLoyaltySummary } from "../../services/api/member-loyalty.api";
import "./MemberLoyaltyPage.css";

const number = (value: number) => value.toLocaleString("vi-VN");
const date = (value: string) => new Date(value).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
const labels: Record<string, string> = {
  EARN: "Tích điểm mua hàng",
  REDEEM: "Đổi điểm",
  EXPIRE: "Điểm hết hạn",
  REFUND_REVERSAL: "Thu hồi điểm hoàn đơn",
  ADJUSTMENT: "Điều chỉnh thủ công",
};

export default function MemberLoyaltyPage() {
  const [data, setData] = useState<MemberLoyaltySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getMemberLoyalty().then((result) => { if (active) setData(result); })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "Không thể tải điểm thưởng."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) return <div className="member-loyalty-state">Đang tải chương trình điểm thưởng...</div>;
  if (error || !data) return <div className="member-loyalty-state is-error">{error || "Không có dữ liệu điểm thưởng."}</div>;

  return (
    <div className="member-loyalty">
      <header className="member-loyalty-heading">
        <div><p className="member-eyebrow">ICON DENIM · LOYALTY PROGRAM</p><h2>Điểm thưởng của tôi</h2><p>Tích lũy qua mỗi đơn hàng và sử dụng điểm để nhận ưu đãi ở lần mua tiếp theo.</p></div>
        <span className="member-loyalty-monogram">ID<span>✦</span></span>
      </header>
      <section className="member-loyalty-hero">
        <div><span className="member-loyalty-kicker">AVAILABLE POINTS</span><strong>{number(data.balance)} <small>điểm</small></strong><p>Giá trị quy đổi hiện tại: <b>{number(Math.floor(data.balance / 100) * 10000)} ₫</b></p></div>
        <div className="member-loyalty-hero-mark">REWARDS<br/>CLUB</div>
      </section>
      <div className="member-loyalty-stats">
        <article><span>Tổng điểm đã tích lũy</span><strong>{number(data.lifetimeEarned)}</strong></article>
        <article><span>Tổng điểm đã sử dụng</span><strong>{number(data.lifetimeSpent)}</strong></article>
        <article><span>Sắp hết hạn trong 30 ngày</span><strong>{number(data.expiringIn30Days)}</strong></article>
      </div>
      <section className="member-loyalty-policy">
        <div><p className="member-eyebrow">HOW IT WORKS</p><h3>Đặc quyền từ mỗi lần mua sắm</h3></div>
        <div className="member-loyalty-policy-grid">
          <div><b>01</b><strong>1 điểm</strong><span>Mỗi 10.000đ chi tiêu hợp lệ</span></div>
          <div><b>02</b><strong>10.000đ</strong><span>Giảm giá khi đổi 100 điểm</span></div>
          <div><b>03</b><strong>12 tháng</strong><span>Thời hạn sử dụng điểm</span></div>
        </div>
        <p className="member-loyalty-footnote">Đơn hàng cần thanh toán và giao thành công. Điểm thưởng độc lập với số dư Ví thành viên. Mức đổi tối thiểu 500 điểm và tối đa 20% giá trị hàng hóa mỗi đơn.</p>
      </section>
      <section className="member-loyalty-history">
        <div className="member-loyalty-section-title"><div><p className="member-eyebrow">POINTS ACTIVITY</p><h3>Lịch sử điểm thưởng</h3></div><span>{data.transactions.length} giao dịch gần nhất</span></div>
        {data.transactions.length === 0 ? <div className="member-loyalty-empty">Giao dịch điểm thưởng sẽ xuất hiện tại đây sau khi đơn hàng đầu tiên được giao thành công.</div> :
          <div className="member-loyalty-table-wrap"><table><thead><tr><th>Hoạt động</th><th>Ngày</th><th>Hết hạn</th><th>Biến động</th><th>Số dư</th></tr></thead><tbody>
            {data.transactions.map((item) => <tr key={item.id}><td><strong>{labels[item.type] ?? item.type}</strong><small>{item.description}</small></td><td>{date(item.createdAt)}</td><td>{item.expiresAt ? date(item.expiresAt) : "—"}</td><td className={item.pointsDelta >= 0 ? "is-positive" : "is-negative"}>{item.pointsDelta > 0 ? "+" : ""}{number(item.pointsDelta)}</td><td>{number(item.balanceAfter)}</td></tr>)}
          </tbody></table></div>}
      </section>
    </div>
  );
}
