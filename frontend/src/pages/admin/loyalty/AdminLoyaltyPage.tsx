import { useCallback, useEffect, useState } from "react";
import {
  adjustAdminLoyaltyPoints, getAdminLoyalty, getAdminLoyaltyMember,
  type AdminLoyaltyMember, type AdminLoyaltyOverview,
} from "../../../services/api/admin-loyalty.api";
import "./AdminLoyaltyPage.css";

const fmt = (n: number) => n.toLocaleString("vi-VN");
export default function AdminLoyaltyPage() {
  const [data, setData] = useState<AdminLoyaltyOverview | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminLoyaltyMember | null>(null);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getAdminLoyaltyMember>> | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await getAdminLoyalty(page, search)); }
    catch (e) { setError(e instanceof Error ? e.message : "Không thể tải dữ liệu."); }
    finally { setLoading(false); }
  }, [page, search]);
  useEffect(() => { void load(); }, [load]);
  async function openMember(member: AdminLoyaltyMember) {
    setSelected(member); setDetail(null); setError("");
    try { setDetail(await getAdminLoyaltyMember(member.accountId)); }
    catch (e) { setError(e instanceof Error ? e.message : "Không thể tải lịch sử."); }
  }
  async function submitAdjustment() {
    if (!selected) return;
    const amount = Number(delta);
    if (!Number.isInteger(amount) || amount === 0 || !reason.trim()) { setError("Nhập số điểm nguyên khác 0 và lý do điều chỉnh."); return; }
    setSaving(true); setError("");
    try {
      await adjustAdminLoyaltyPoints(selected.accountId, amount, reason.trim());
      setDelta(""); setReason("");
      await load(); await openMember(selected);
    } catch (e) { setError(e instanceof Error ? e.message : "Không thể điều chỉnh điểm."); }
    finally { setSaving(false); }
  }
  return <div className="admin-loyalty">
    <header className="admin-loyalty-heading"><div><span className="admin-loyalty-eyebrow">MEMBER EXPERIENCE / REWARDS</span><h1>Loyalty & Rewards</h1><p>Quản lý điểm thưởng, số dư và lịch sử điều chỉnh của thành viên.</p></div><span className="admin-loyalty-mark">ID.</span></header>
    {error && <div className="admin-loyalty-error" role="alert">{error}</div>}
    <section className="admin-loyalty-kpis">
      <article><span>Tổng điểm đang lưu hành</span><strong>{fmt(data?.summary.outstandingPoints ?? 0)}</strong><small>Điểm trong tài khoản thành viên</small></article>
      <article><span>Tổng điểm đã phát hành</span><strong>{fmt(data?.summary.lifetimeIssued ?? 0)}</strong><small>Ghi nhận tích lũy trọn đời</small></article>
      <article><span>Tổng điểm đã sử dụng</span><strong>{fmt(data?.summary.lifetimeSpent ?? 0)}</strong><small>Đổi điểm và điều chỉnh giảm</small></article>
    </section>
    <section className="admin-loyalty-panel">
      <div className="admin-loyalty-toolbar"><div><span className="admin-loyalty-eyebrow">MEMBER POINT ACCOUNTS</span><h2>Danh sách tài khoản điểm</h2></div><input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Tìm tên, email hoặc số điện thoại..." /></div>
      {loading ? <div className="admin-loyalty-empty">Đang tải dữ liệu...</div> : !data?.members.length ? <div className="admin-loyalty-empty">Chưa có tài khoản điểm thưởng.</div> :
        <div className="admin-loyalty-table-wrap"><table><thead><tr><th>Thành viên</th><th>Liên hệ</th><th>Số dư</th><th>Đã tích lũy</th><th>Đã sử dụng</th><th></th></tr></thead><tbody>
          {data.members.map(member => <tr key={member.id}><td><strong>{member.account.person.fullName}</strong><small>Member #{member.accountId}</small></td><td>{member.account.email || member.account.phone || "—"}</td><td><b>{fmt(member.balance)}</b></td><td>{fmt(member.lifetimeEarned)}</td><td>{fmt(member.lifetimeSpent)}</td><td><button type="button" onClick={() => void openMember(member)}>Chi tiết ↗</button></td></tr>)}
        </tbody></table></div>}
      <footer className="admin-loyalty-pagination"><span>{data?.pagination.total ?? 0} thành viên</span><div><button disabled={page <= 1} onClick={() => setPage(v => v - 1)}>Trước</button><span>{page} / {Math.max(1, data?.pagination.totalPages ?? 1)}</span><button disabled={page >= (data?.pagination.totalPages ?? 1)} onClick={() => setPage(v => v + 1)}>Sau</button></div></footer>
    </section>
    {selected && <div className="admin-loyalty-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setSelected(null); }}><section className="admin-loyalty-drawer" role="dialog" aria-modal="true" aria-label="Chi tiết điểm thưởng">
      <header><div><span className="admin-loyalty-eyebrow">POINTS ACCOUNT</span><h2>{selected.account.person.fullName}</h2><p>{selected.account.email || selected.account.phone || `Member #${selected.accountId}`}</p></div><button onClick={() => setSelected(null)} aria-label="Đóng">×</button></header>
      {detail && <><div className="admin-loyalty-drawer-balance"><span>Số dư điểm hiện tại</span><strong>{fmt(detail.balance)} điểm</strong><small>Đã tích lũy {fmt(detail.lifetimeEarned)} · Đã sử dụng {fmt(detail.lifetimeSpent)}</small></div>
        <div className="admin-loyalty-adjust"><h3>Điều chỉnh điểm thủ công</h3><p>Số dương để cộng điểm, số âm để trừ điểm. Lý do được lưu trong lịch sử.</p><div><input type="number" value={delta} onChange={e => setDelta(e.target.value)} placeholder="Ví dụ: 500 hoặc -100" /><input value={reason} onChange={e => setReason(e.target.value)} placeholder="Lý do điều chỉnh" /></div><button disabled={saving} onClick={() => void submitAdjustment()}>{saving ? "Đang lưu..." : "Xác nhận điều chỉnh"}</button></div>
        <div className="admin-loyalty-history"><h3>Lịch sử giao dịch</h3>{detail.transactions.map(t => <article key={t.id}><div><strong>{t.type}</strong><small>{t.description || "Không có ghi chú"} · {new Date(t.createdAt).toLocaleString("vi-VN")}</small></div><b className={t.pointsDelta >= 0 ? "positive" : "negative"}>{t.pointsDelta > 0 ? "+" : ""}{fmt(t.pointsDelta)}</b></article>)}</div>
      </>}
    </section></div>}
  </div>;
}
