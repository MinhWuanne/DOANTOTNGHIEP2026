import { useEffect, useMemo, useState } from "react";
import { getAccessToken } from "../../../utils/auth";
import { getAdminAccounts, type AdminAccount } from "../../../services/api/admin.api";
import { API_BASE_URL } from "../../../services/api/api-config";
import "./AdminPermissionsPage.css";

const GROUPS: { key: string; label: string; actions: { key: string; label: string }[] }[] = [
  { key: "DASHBOARD", label: "Dashboard", actions: [{ key: "VIEW", label: "Xem" }] },
  { key: "PRODUCTS", label: "Sản phẩm & danh mục", actions: [{ key: "VIEW", label: "Xem" }, { key: "CREATE", label: "Tạo" }, { key: "UPDATE", label: "Chỉnh sửa" }, { key: "DELETE", label: "Xóa" }] },
  { key: "INVENTORY", label: "Kho hàng", actions: [{ key: "VIEW", label: "Xem" }, { key: "CREATE", label: "Tạo phiếu" }, { key: "UPDATE", label: "Chỉnh sửa" }, { key: "APPROVE", label: "Xác nhận" }] },
  { key: "MEMBERS", label: "Thành viên", actions: [{ key: "VIEW", label: "Xem" }, { key: "CREATE", label: "Tạo" }, { key: "UPDATE", label: "Chỉnh sửa / khóa" }, { key: "DELETE", label: "Xóa" }] },
  { key: "FRANCHISES", label: "Đại lý", actions: [{ key: "VIEW", label: "Xem" }, { key: "CREATE", label: "Tạo" }, { key: "UPDATE", label: "Chỉnh sửa" }, { key: "DELETE", label: "Xóa" }] },
  { key: "ORDERS", label: "Đơn hàng", actions: [{ key: "VIEW", label: "Xem" }, { key: "UPDATE", label: "Cập nhật" }, { key: "APPROVE", label: "Xác nhận / xử lý" }] },
  { key: "PAYMENTS", label: "Thanh toán", actions: [{ key: "VIEW", label: "Xem" }, { key: "APPROVE", label: "Xác nhận" }] },
  { key: "COMMISSIONS", label: "Hoa hồng", actions: [{ key: "VIEW", label: "Xem" }, { key: "APPROVE", label: "Duyệt" }] },
  { key: "WALLETS", label: "Ví & điều chỉnh số dư", actions: [{ key: "VIEW", label: "Xem" }, { key: "UPDATE", label: "Tạo điều chỉnh" }, { key: "APPROVE", label: "Xác nhận" }] },
  { key: "WITHDRAWALS", label: "Rút tiền", actions: [{ key: "VIEW", label: "Xem" }, { key: "APPROVE", label: "Duyệt / từ chối / hoàn tất" }] },
  { key: "RETURNS", label: "Đổi trả", actions: [{ key: "VIEW", label: "Xem" }, { key: "UPDATE", label: "Cập nhật" }, { key: "APPROVE", label: "Duyệt / từ chối" }] },
  { key: "SUPPORT", label: "Chăm sóc khách hàng", actions: [{ key: "VIEW", label: "Xem" }, { key: "CREATE", label: "Tạo phản hồi" }, { key: "UPDATE", label: "Cập nhật" }, { key: "APPROVE", label: "Phân công / xử lý" }] },
];

export default function AdminPermissionsPage() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const token = getAccessToken("SUPER_ADMIN");

  useEffect(() => {
    if (!token) { setError("Phiên SUPER ADMIN không hợp lệ."); setLoading(false); return; }
    void getAdminAccounts(token).then((items) => {
      const normalAdmins = items.filter((item) => item.role === "ADMIN");
      setAdmins(normalAdmins);
      if (normalAdmins[0]) setSelectedId(normalAdmins[0].id);
    }).catch((e: unknown) => setError(e instanceof Error ? e.message : "Không thể tải ADMIN."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!token || !selectedId) { setPermissions([]); return; }
    let active = true;
    fetch(`${API_BASE_URL}/admin/admins/${selectedId}/permissions`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Không thể tải quyền.");
        if (active) setPermissions(data.data.permissions ?? []);
      })
      .catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : "Không thể tải quyền."); });
    return () => { active = false; };
  }, [selectedId, token]);

  const selectedAdmin = useMemo(() => admins.find((item) => item.id === selectedId), [admins, selectedId]);
  function toggle(permission: string) {
    setPermissions((current) => current.includes(permission)
      ? current.filter((item) => item !== permission)
      : [...current, permission]);
    setMessage("");
  }
  function toggleGroup(group: typeof GROUPS[number]) {
    const keys = group.actions.map((action) => `${group.key}.${action.key}`);
    const allSelected = keys.every((key) => permissions.includes(key));
    setPermissions((current) => allSelected ? current.filter((key) => !keys.includes(key)) : [...new Set([...current, ...keys])]);
    setMessage("");
  }
  async function save() {
    if (!token || !selectedId) return;
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/admin/admins/${selectedId}/permissions`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ permissions }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Không thể lưu phân quyền.");
      setMessage("Đã lưu ma trận quyền cho tài khoản ADMIN.");
    } catch (e) { setError(e instanceof Error ? e.message : "Không thể lưu phân quyền."); }
    finally { setSaving(false); }
  }

  return <section className="admin-permissions">
    <header className="admin-permissions__header">
      <div><span className="admin-permissions__eyebrow">SECURITY / ACCESS CONTROL</span><h1>Phân quyền quản trị</h1><p>Thiết lập quyền truy cập theo nhóm nghiệp vụ và hành động cho từng ADMIN.</p></div>
      <button type="button" onClick={save} disabled={!selectedId || saving}>{saving ? "ĐANG LƯU..." : "LƯU PHÂN QUYỀN"}</button>
    </header>
    <div className="admin-permissions__notice"><strong>SUPER ADMIN có toàn quyền.</strong> Ma trận bên dưới chỉ áp dụng cho tài khoản ADMIN. Quản lý tài khoản quản trị không thể cấp quyền cho ADMIN.</div>
    <div className="admin-permissions__toolbar"><label htmlFor="permission-admin">Tài khoản ADMIN</label><select id="permission-admin" value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setMessage(""); setError(""); }}><option value="">Chọn tài khoản</option>{admins.map((admin) => <option key={admin.id} value={admin.id}>{admin.username} · {admin.email}</option>)}</select><span>{selectedAdmin?.status === "ACTIVE" ? "ĐANG HOẠT ĐỘNG" : selectedAdmin ? "ĐÃ KHÓA" : "CHƯA CHỌN"}</span></div>
    {error && <div className="admin-permissions__error">{error}</div>}
    {message && <div className="admin-permissions__success">{message}</div>}
    {loading ? <div className="admin-permissions__empty">Đang tải danh sách tài khoản...</div> : !selectedId ? <div className="admin-permissions__empty">Chưa có tài khoản ADMIN để phân quyền.</div> :
      <div className="admin-permissions__grid">{GROUPS.map((group) => {
        const keys = group.actions.map((action) => `${group.key}.${action.key}`);
        const selectedCount = keys.filter((key) => permissions.includes(key)).length;
        return <article className="admin-permissions__card" key={group.key}>
          <div className="admin-permissions__card-head"><div><h2>{group.label}</h2><span>{selectedCount}/{keys.length} quyền được cấp</span></div><button type="button" onClick={() => toggleGroup(group)}>{selectedCount === keys.length ? "Bỏ chọn" : "Chọn tất cả"}</button></div>
          <div className="admin-permissions__actions">{group.actions.map((action) => {
            const key = `${group.key}.${action.key}`;
            return <label key={key}><input type="checkbox" checked={permissions.includes(key)} onChange={() => toggle(key)} /><span>{action.label}</span></label>;
          })}</div>
        </article>;
      })}</div>}
    <footer className="admin-permissions__footer"><span>{permissions.length} quyền đang được chọn</span><button type="button" onClick={save} disabled={!selectedId || saving}>{saving ? "ĐANG LƯU..." : "LƯU THAY ĐỔI"}</button></footer>
  </section>;
}
