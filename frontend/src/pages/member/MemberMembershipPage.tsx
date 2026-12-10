import { useEffect, useState } from "react";
import { getMemberMembership, type MemberMembership, type MembershipTier } from "../../services/api/member-membership.api";

const formatVnd = (value: number) => `${Math.round(value).toLocaleString("vi-VN")} ₫`;
const tierNames: Record<string, string> = {
  MEMBER: "Member cơ bản",
  SILVER: "Silver",
  GOLD: "Gold",
  PLATINUM: "Platinum",
  DIAMOND: "Diamond",
};
const tierRank: Record<string, number> = {
  MEMBER: 0, SILVER: 1, GOLD: 2, PLATINUM: 3, DIAMOND: 4,
};

function MemberMembershipPage() {
  const [membership, setMembership] = useState<MemberMembership | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getMemberMembership()
      .then((data) => { if (active) setMembership(data); })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Không thể tải thông tin hạng thành viên.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (loading) return <section className="member-membership-page"><div className="member-membership-state">Đang cập nhật hồ sơ thành viên...</div></section>;
  if (error || !membership) return (
    <section className="member-membership-page">
      <div className="member-membership-state member-membership-error" role="alert">
        <strong>Chưa thể tải hạng thành viên</strong>
        <p>{error || "Dữ liệu thành viên hiện chưa khả dụng."}</p>
        <button type="button" onClick={() => window.location.reload()}>Thử tải lại</button>
      </div>
    </section>
  );

  const target = membership.currentQuarter.nextTier;
  const orderProgress = target ? Math.min(100, membership.currentQuarter.orderCount / target.minOrders * 100) : 100;
  const spendProgress = target ? Math.min(100, membership.currentQuarter.totalSpent / target.minSpend * 100) : 100;
  const projectedName = tierNames[membership.currentQuarter.projectedTier] ?? "Member cơ bản";
  const isProjectedUpgrade = tierRank[membership.currentQuarter.projectedTier] > tierRank[membership.currentTier];

  return (
    <section className="member-membership-page">
      <header className="member-membership-heading">
        <div>
          <p className="member-eyebrow">PREMIUM MEMBERSHIP</p>
          <h2>Đặc quyền thành viên</h2>
          <p>Hạng thành viên được xét lại sau mỗi quý, dựa trên hoạt động mua sắm thực tế.</p>
        </div>
        <span className="member-membership-cycle">QUARTERLY REVIEW · 90 DAYS</span>
      </header>

      <section className={`member-membership-hero member-membership-${membership.currentTier.toLowerCase()}`}>
        <div className="member-membership-hero-orbit" aria-hidden="true" />
        <div className="member-membership-hero-copy">
          <p className="member-membership-overline">HẠNG ĐANG ÁP DỤNG</p>
          <h3>{membership.currentTierLabel}</h3>
          <p>Được xác định từ kết quả kỳ {membership.previousQuarter.label}</p>
        </div>
        <div className="member-membership-hero-mark" aria-hidden="true">
          {membership.currentTier === "MEMBER" ? "M" : membership.currentTier.slice(0, 1)}
        </div>
        <div className="member-membership-hero-foot">
          <span>Kỳ trước · {membership.previousQuarter.label}</span>
          <strong>{membership.previousQuarter.orderCount} đơn · {formatVnd(membership.previousQuarter.totalSpent)}</strong>
        </div>
      </section>

      <div className="member-membership-section-title">
        <div>
          <p className="member-eyebrow">YOUR NEXT LEVEL</p>
          <h3>Tiến độ kỳ {membership.currentQuarter.label}</h3>
        </div>
        <span className="member-membership-days">{membership.currentQuarter.daysRemaining} ngày còn lại</span>
      </div>

      <div className="member-membership-projection">
        <div>
          <span>Hạng dự kiến nếu kết thúc kỳ ngay lúc này</span>
          <strong>{projectedName}</strong>
        </div>
        <p>{isProjectedUpgrade ? "Bạn đang có tiến độ nâng hạng. Hãy tiếp tục duy trì cả hai điều kiện." : "Tiếp tục mua sắm để duy trì hoặc nâng hạng ở kỳ tiếp theo."}</p>
      </div>

      {target ? (
        <div className="member-membership-progress-grid">
          <article className="member-membership-progress-card">
            <div className="member-membership-progress-top">
              <span>ĐƠN HÀNG HỢP LỆ</span>
              <strong>{membership.currentQuarter.orderCount} <small>/ {target.minOrders}</small></strong>
            </div>
            <div className="member-membership-track"><span style={{ width: `${orderProgress}%` }} /></div>
            <p>{Math.max(0, target.minOrders - membership.currentQuarter.orderCount)} đơn nữa để đạt mốc {target.label}</p>
          </article>
          <article className="member-membership-progress-card">
            <div className="member-membership-progress-top">
              <span>GIÁ TRỊ MUA HỢP LỆ</span>
              <strong>{formatVnd(membership.currentQuarter.totalSpent)}</strong>
            </div>
            <div className="member-membership-track"><span style={{ width: `${spendProgress}%` }} /></div>
            <p>Còn {formatVnd(Math.max(0, target.minSpend - membership.currentQuarter.totalSpent))} để đạt mốc {target.label}</p>
          </article>
        </div>
      ) : null}

      <div className="member-membership-section-title member-membership-tiers-title">
        <div>
          <p className="member-eyebrow">MEMBERSHIP LADDER</p>
          <h3>Bốn cấp bậc đặc quyền</h3>
        </div>
        <span>Đạt đồng thời hai điều kiện</span>
      </div>

      <div className="member-membership-tier-grid">
        {membership.tiers.map((tier: MembershipTier) => {
          const reached = tierRank[membership.currentQuarter.projectedTier] >= tierRank[tier.key];
          const activeTier = membership.currentTier === tier.key;
          return (
            <article className={`member-membership-tier-card member-tier-${tier.key.toLowerCase()} ${activeTier ? "is-active" : ""} ${reached ? "is-reached" : ""}`} key={tier.key}>
              <div className="member-membership-tier-top">
                <span>{tier.label}</span>
                {activeTier ? <small>ĐANG ÁP DỤNG</small> : reached ? <small>ĐÃ ĐẠT TRONG KỲ</small> : null}
              </div>
              <strong>{tier.minOrders} đơn</strong>
              <p>Tổng giá trị mua từ {formatVnd(tier.minSpend)}</p>
              <span className="member-membership-tier-rule">Và đồng thời đạt số đơn tối thiểu</span>
            </article>
          );
        })}
      </div>

      <aside className="member-membership-policy">
        <span className="member-membership-policy-icon" aria-hidden="true">i</span>
        <div>
          <strong>Nguyên tắc xét hạng</strong>
          <p>Chỉ tính đơn đã giao trong quý. Giá trị mua là tạm tính hàng hóa sau giảm giá, không bao gồm phí vận chuyển. Đơn đã hoàn tiền toàn bộ không được tính. Hạng mới có hiệu lực từ quý kế tiếp.</p>
        </div>
      </aside>
    </section>
  );
}

export default MemberMembershipPage;
