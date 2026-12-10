import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "../../../services/api/api-config";
import { getAccessToken } from "../../../utils/auth";
import "./SuperAdminAuditLogsPage.css";

type AuditLog = {
  id: string; adminId: string | null; adminUsername: string; adminRole: string;
  action: string; module: string; method: string; path: string; statusCode: number;
  ipAddress: string | null; userAgent: string | null; createdAt: string;
};
type AuditResponse = {
  items: AuditLog[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  modules: string[];
};

function SuperAdminAuditLogsPage() {
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [admin, setAdmin] = useState("");
  const [action, setAction] = useState("");
  const [module, setModule] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = getAccessToken("SUPER_ADMIN");
      if (!token) throw new Error("Phiên đăng nhập đã hết hạn.");
      const params = new URLSearchParams({ page: String(page), limit: "25" });
      if (search.trim()) params.set("search", search.trim());
      if (admin.trim()) params.set("admin", admin.trim());
      if (action) params.set("action", action);
      if (module) params.set("module", module);
      const response = await fetch(`${API_BASE_URL}/admin/audit-logs?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error ?? "Không thể tải Audit Log.");
      setData(result.data as AuditResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tải Audit Log.");
    } finally {
      setLoading(false);
    }
  }, [page, search, admin, action, module]);

  useEffect(() => { void load(); }, [load]);

  const formatDate = (value: string) => new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium", timeStyle: "medium",
  }).format(new Date(value));

  return (
    <div className="sal-page">
      <section className="sal-hero">
        <div>
          <span className="sal-eyebrow">SECURITY & GOVERNANCE</span>
          <h1>Audit Log</h1>
          <p>The activity trail of administrative operations across Denim Ecommerce.</p>
        </div>
        <div className="sal-live"><i /> SYSTEM TRACE</div>
      </section>

      <section className="sal-summary">
        <div><span>TỔNG SỰ KIỆN</span><strong>{data?.pagination.total ?? "—"}</strong><small>Nhật ký được ghi nhận</small></div>
        <div><span>TRANG HIỆN TẠI</span><strong>{data ? `${data.pagination.page}/${Math.max(data.pagination.totalPages, 1)}` : "—"}</strong><small>25 bản ghi mỗi trang</small></div>
        <div><span>PHẠM VI</span><strong>ADMIN</strong><small>Hoạt động quản trị đã xác thực</small></div>
      </section>

      <section className="sal-panel">
        <div className="sal-panel-head">
          <div><span className="sal-eyebrow">EVENT EXPLORER</span><h2>Nhật ký hoạt động</h2><p>Tra cứu và kiểm tra dấu vết thao tác quản trị.</p></div>
          <button type="button" className="sal-refresh" onClick={() => void load()} disabled={loading}>↻ Làm mới</button>
        </div>
        <div className="sal-filters">
          <label className="sal-search"><span>Tìm kiếm</span><input value={search} onChange={e => { setPage(1); setSearch(e.target.value); }} placeholder="ADMIN, endpoint, module..." /></label>
          <label><span>Tài khoản ADMIN</span><input value={admin} onChange={e => { setPage(1); setAdmin(e.target.value); }} placeholder="Tên đăng nhập" /></label>
          <label><span>Phương thức</span><select value={action} onChange={e => { setPage(1); setAction(e.target.value); }}><option value="">Tất cả</option><option value="POST">POST</option><option value="PUT">PUT</option><option value="PATCH">PATCH</option><option value="DELETE">DELETE</option></select></label>
          <label><span>Module</span><select value={module} onChange={e => { setPage(1); setModule(e.target.value); }}><option value="">Tất cả module</option>{(data?.modules ?? []).map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        </div>

        {error && <div className="sal-error">{error}</div>}
        <div className="sal-table-wrap">
          <table className="sal-table">
            <thead><tr><th>THỜI GIAN</th><th>ADMIN</th><th>THAO TÁC</th><th>MODULE / ENDPOINT</th><th>STATUS</th><th></th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="sal-empty">Đang tải nhật ký...</td></tr> :
                !data?.items.length ? <tr><td colSpan={6} className="sal-empty">Chưa có sự kiện phù hợp.</td></tr> :
                data.items.map(item => <tr key={item.id}>
                  <td className="sal-date">{formatDate(item.createdAt)}</td>
                  <td><strong className="sal-admin">{item.adminUsername}</strong><small className="sal-muted">{item.adminRole} · #{item.adminId ?? "—"}</small></td>
                  <td><span className="sal-method">{item.method}</span></td>
                  <td><strong className="sal-module">{item.module}</strong><small className="sal-muted sal-path">{item.path}</small></td>
                  <td><span className={`sal-status ${item.statusCode >= 400 ? "failed" : "success"}`}>{item.statusCode}</span></td>
                  <td><button className="sal-detail" type="button" onClick={() => setSelected(item)}>Chi tiết</button></td>
                </tr>)}
            </tbody>
          </table>
        </div>
        <div className="sal-table-foot">
          <span>{data ? `Hiển thị ${data.items.length} / ${data.pagination.total} sự kiện` : "—"}</span>
          <div><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(v => v - 1)}>Trước</button><b>{page}</b><button type="button" disabled={!data || page >= data.pagination.totalPages || loading} onClick={() => setPage(v => v + 1)}>Tiếp</button></div>
        </div>
      </section>

      {selected && <div className="sal-modal-backdrop" role="presentation" onClick={() => setSelected(null)}>
        <section className="sal-modal" role="dialog" aria-modal="true" aria-label="Chi tiết sự kiện" onClick={e => e.stopPropagation()}>
          <div className="sal-modal-head"><div><span className="sal-eyebrow">EVENT DETAIL · #{selected.id}</span><h2>Chi tiết hoạt động</h2></div><button type="button" onClick={() => setSelected(null)}>×</button></div>
          <dl>{[
            ["Thời gian", formatDate(selected.createdAt)], ["Tài khoản", selected.adminUsername],
            ["Vai trò", selected.adminRole], ["Admin ID", selected.adminId ?? "—"],
            ["Hành động", selected.action], ["Module", selected.module],
            ["HTTP status", String(selected.statusCode)], ["Endpoint", selected.path],
            ["IP address", selected.ipAddress ?? "Không có dữ liệu"], ["User agent", selected.userAgent ?? "Không có dữ liệu"],
          ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <p className="sal-note">Request body không được lưu trong Audit Log nhằm tránh ghi nhận mật khẩu, token hoặc dữ liệu nhạy cảm.</p>
        </section>
      </div>}
    </div>
  );
}
export default SuperAdminAuditLogsPage;
