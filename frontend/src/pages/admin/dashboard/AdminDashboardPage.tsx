import { useEffect, useMemo, useState } from "react";
import {
  getAdminProducts,
} from "../../../services/api/admin-product.api";
import {
  getAdminMembers,
  type AdminMember,
} from "../../../services/api/admin-member.api";
import {
  getAdminFranchises,
  type AdminFranchise,
} from "../../../services/api/admin-franchise.api";
import {
  getAdminOrders,
  type AdminOrderListItem,
} from "../../../services/api/admin-order.api";
import { getAccessToken } from "../../../utils/auth";
import "./AdminDashboardPage.css";

type Period = 7 | 30 | 90;

const PERIOD_OPTIONS: Array<{ value: Period; label: string }> = [
  { value: 7, label: "7 ngày" },
  { value: 30, label: "30 ngày" },
  { value: 90, label: "90 ngày" },
];

function formatMoney(value: number | string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 0,
  }).format(amount) + " ₫";
}

function formatCompactMoney(value: number) {
  if (value >= 1_000_000_000) {
    return (value / 1_000_000_000).toLocaleString("vi-VN", {
      maximumFractionDigits: 1,
    }) + " tỷ";
  }
  if (value >= 1_000_000) {
    return (value / 1_000_000).toLocaleString("vi-VN", {
      maximumFractionDigits: 1,
    }) + " tr";
  }
  return formatMoney(value);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getOrderStatusLabel(status: AdminOrderListItem["status"]) {
  const labels: Record<AdminOrderListItem["status"], string> = {
    PENDING: "Chờ xử lý",
    CONFIRMED: "Đã xác nhận",
    PROCESSING: "Đang xử lý",
    SHIPPING: "Đang giao",
    DELIVERED: "Đã giao",
    CANCELLED: "Đã hủy",
    RETURNED: "Đã trả hàng",
  };
  return labels[status] ?? status;
}

function getPaymentStatusLabel(status: AdminOrderListItem["paymentStatus"]) {
  const labels: Record<AdminOrderListItem["paymentStatus"], string> = {
    UNPAID: "Chưa thanh toán",
    PENDING: "Đang xử lý",
    PAID: "Đã thanh toán",
    FAILED: "Thất bại",
    REFUNDED: "Đã hoàn tiền",
  };
  return labels[status] ?? status;
}

function getStatusClass(status: AdminOrderListItem["status"]) {
  if (status === "DELIVERED") return "is-success";
  if (status === "CANCELLED" || status === "RETURNED") return "is-danger";
  if (status === "PENDING" || status === "CONFIRMED") return "is-warning";
  return "is-info";
}

function getPaymentClass(status: AdminOrderListItem["paymentStatus"]) {
  if (status === "PAID") return "is-success";
  if (status === "FAILED" || status === "REFUNDED") return "is-danger";
  if (status === "PENDING") return "is-warning";
  return "is-neutral";
}

function getPeriodStart(period: Period) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - (period - 1));
  return date;
}

function getLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getCalendarDayOffset(start: Date, current: Date) {
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const currentUtc = Date.UTC(current.getFullYear(), current.getMonth(), current.getDate());
  return Math.floor((currentUtc - startUtc) / 86_400_000);
}

function AdminDashboardPage() {
  const [period, setPeriod] = useState<Period>(30);
  const [productTotal, setProductTotal] = useState(0);
  const [activeProductTotal, setActiveProductTotal] = useState(0);
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [franchises, setFranchises] = useState<AdminFranchise[]>([]);
  const [orders, setOrders] = useState<AdminOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  async function loadDashboard(isRefresh = false) {
    const accessToken = getAccessToken("ADMIN");
    if (!accessToken) {
      setLoadErrors(["Không tìm thấy phiên đăng nhập quản trị."]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadErrors([]);

    const results = await Promise.allSettled([
      getAdminProducts(accessToken),
      getAdminMembers(accessToken),
      getAdminFranchises(accessToken),
      getAdminOrders(accessToken),
    ]);

    const errors: string[] = [];

    if (results[0].status === "fulfilled") {
      setProductTotal(results[0].value.summary.total);
      setActiveProductTotal(results[0].value.summary.active);
    } else errors.push("Sản phẩm");

    if (results[1].status === "fulfilled") {
      setMembers(results[1].value);
    } else errors.push("Thành viên");

    if (results[2].status === "fulfilled") {
      setFranchises(results[2].value);
    } else errors.push("Franchise");

    if (results[3].status === "fulfilled") {
      setOrders(results[3].value);
    } else errors.push("Đơn hàng");

    setLoadErrors(errors);
    setLastUpdated(new Date());
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => {
    void loadDashboard();
    // Dashboard loads once on entry; manual refresh is available in the header.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const metrics = useMemo(() => {
    const start = getPeriodStart(period);
    const end = new Date();
    const periodOrders = orders.filter((order) => {
      const createdAt = new Date(order.createdAt);
      return !Number.isNaN(createdAt.getTime()) && createdAt >= start && createdAt <= end;
    });

    // Operational order value excludes cancelled and returned orders.
    // This is not recognized revenue; revenue requires delivery and confirmed payment.
    const validPeriodOrders = periodOrders.filter(
      (order) => !["CANCELLED", "RETURNED"].includes(order.status),
    );
    const orderValue = validPeriodOrders.reduce(
      (total, order) => total + (Number(order.totalAmount) || 0),
      0,
    );

    const attentionOrders = orders.filter((order) =>
      ["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status),
    ).length;

    const failedPayments = orders.filter(
      (order) => order.paymentStatus === "FAILED",
    ).length;

    const activeMembers = members.filter(
      (member) => member.status === "ACTIVE",
    ).length;

    const activeFranchises = franchises.filter(
      (franchise) =>
        franchise.status === "ACTIVE" &&
        franchise.franchiseProfile?.status === "ACTIVE",
    ).length;

    const franchiseOrders = periodOrders.filter(
      (order) => order.account.platform === "FRANCHISE",
    ).length;

    const memberOrders = periodOrders.length - franchiseOrders;

    return {
      periodOrders,
      validPeriodOrders,
      orderValue,
      attentionOrders,
      failedPayments,
      activeMembers,
      activeFranchises,
      franchiseOrders,
      memberOrders,
    };
  }, [period, orders, members, franchises]);

  const chartData = useMemo(() => {
    const start = getPeriodStart(period);
    const bucketCount = period === 90 ? 13 : period;
    const bucketDays = period === 90 ? 7 : 1;
    const buckets = Array.from({ length: bucketCount }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index * bucketDays);
      return {
        key: getLocalDateKey(date),
        date,
        count: 0,
        value: 0,
      };
    });

    for (const order of metrics.validPeriodOrders) {
      const createdAt = new Date(order.createdAt);
      if (Number.isNaN(createdAt.getTime())) continue;
      const dayOffset = getCalendarDayOffset(start, createdAt);
      const bucketIndex = Math.min(
        bucketCount - 1,
        Math.max(0, Math.floor(dayOffset / bucketDays)),
      );
      if (buckets[bucketIndex]) {
        buckets[bucketIndex].count += 1;
        buckets[bucketIndex].value += Number(order.totalAmount) || 0;
      }
    }

    const maxValue = Math.max(...buckets.map((bucket) => bucket.value), 1);
    return buckets.map((bucket) => ({
      ...bucket,
      height: Math.max(bucket.value > 0 ? 5 : 2, (bucket.value / maxValue) * 100),
      label: period === 90
        ? new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(bucket.date)
        : new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit" }).format(bucket.date),
    }));
  }, [metrics.periodOrders, period]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
        )
        .slice(0, 6),
    [orders],
  );

  const periodLabel = PERIOD_OPTIONS.find((item) => item.value === period)?.label;

  return (
    <div className="admin-page admin-dashboard-v13">
      <header className="admin-dashboard-v13__header">
        <div>
          <div className="admin-dashboard-v13__eyebrow">BUSINESS OVERVIEW</div>
          <h1>Trung tâm điều hành</h1>
          <p>Theo dõi tình hình kinh doanh và các hoạt động cần ưu tiên xử lý.</p>
        </div>
        <div className="admin-dashboard-v13__header-actions">
          <div className="admin-dashboard-v13__updated">
            <span className="admin-dashboard-v13__live-dot" />
            {lastUpdated
              ? `Cập nhật lúc ${lastUpdated.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
              : "Dữ liệu hệ thống"}
          </div>
          <button
            type="button"
            className="admin-dashboard-v13__refresh"
            onClick={() => void loadDashboard(true)}
            disabled={loading || refreshing}
          >
            <span className={refreshing ? "is-spinning" : ""}>↻</span>
            {refreshing ? "Đang tải..." : "Làm mới dữ liệu"}
          </button>
        </div>
      </header>

      {loadErrors.length > 0 && (
        <div className="admin-dashboard-v13__warning" role="alert">
          <strong>Một số dữ liệu chưa tải được</strong>
          <span>{loadErrors.join(", ")}. Các chỉ số thuộc nhóm này có thể chưa đầy đủ. Hãy thử làm mới dữ liệu.</span>
        </div>
      )}

      <section className="admin-dashboard-v13__toolbar">
        <div>
          <span className="admin-dashboard-v13__toolbar-label">TỔNG QUAN HOẠT ĐỘNG</span>
          <strong>{periodLabel} gần nhất</strong>
        </div>
        <div className="admin-dashboard-v13__period" role="group" aria-label="Khoảng thời gian">
          {PERIOD_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={period === option.value ? "is-active" : ""}
              onClick={() => setPeriod(option.value)}
              aria-pressed={period === option.value}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="admin-card">
          <div className="admin-loading">Đang tổng hợp dữ liệu điều hành...</div>
        </div>
      ) : (
        <>
          <section className="admin-dashboard-v13__kpis">
            <article className="admin-dashboard-v13__kpi admin-dashboard-v13__kpi--primary">
              <div className="admin-dashboard-v13__kpi-top">
                <span>GIÁ TRỊ ĐƠN HÀNG HỢP LỆ</span>
                <span className="admin-dashboard-v13__kpi-icon">₫</span>
              </div>
              <strong>{formatCompactMoney(metrics.orderValue)}</strong>
              <small>Không bao gồm đơn đã hủy hoặc đã trả; chưa phải doanh thu ghi nhận.</small>
            </article>

            <article className="admin-dashboard-v13__kpi">
              <div className="admin-dashboard-v13__kpi-top">
                <span>ĐƠN HÀNG MỚI</span>
                <span className="admin-dashboard-v13__kpi-icon">▤</span>
              </div>
              <strong>{metrics.periodOrders.length.toLocaleString("vi-VN")}</strong>
              <small>{periodLabel} gần nhất</small>
            </article>

            <article className="admin-dashboard-v13__kpi">
              <div className="admin-dashboard-v13__kpi-top">
                <span>THÀNH VIÊN HOẠT ĐỘNG</span>
                <span className="admin-dashboard-v13__kpi-icon">♙</span>
              </div>
              <strong>{metrics.activeMembers.toLocaleString("vi-VN")}</strong>
              <small>Trên {members.length.toLocaleString("vi-VN")} tài khoản thành viên</small>
            </article>

            <article className="admin-dashboard-v13__kpi">
              <div className="admin-dashboard-v13__kpi-top">
                <span>FRANCHISE HOẠT ĐỘNG</span>
                <span className="admin-dashboard-v13__kpi-icon">⌂</span>
              </div>
              <strong>{metrics.activeFranchises.toLocaleString("vi-VN")}</strong>
              <small>Trên {franchises.length.toLocaleString("vi-VN")} tài khoản franchise</small>
            </article>
          </section>

          <section className="admin-dashboard-v13__main-grid">
            <article className="admin-card admin-dashboard-v13__chart-card">
              <div className="admin-dashboard-v13__section-heading">
                <div>
                  <span className="admin-dashboard-v13__section-kicker">ORDER PERFORMANCE</span>
                  <h2>Diễn biến đơn hàng</h2>
                  <p>Giá trị đơn hợp lệ theo ngày tạo; loại trừ đơn đã hủy và đã trả.</p>
                </div>
                <div className="admin-dashboard-v13__chart-legend">
                  <span />
                  Giá trị đơn hợp lệ
                </div>
              </div>
              <div className="admin-dashboard-v13__chart-summary">
                <strong>{formatMoney(metrics.orderValue)}</strong>
                <span>{metrics.validPeriodOrders.length} đơn hợp lệ trong kỳ</span>
              </div>
              {metrics.validPeriodOrders.length === 0 ? (
                <div className="admin-dashboard-v13__empty-chart">
                  Chưa có đơn hàng hợp lệ trong khoảng thời gian này.
                </div>
              ) : (
                <div className={`admin-dashboard-v13__bars ${period === 90 ? "is-weekly" : period === 7 ? "is-short" : ""}`}>
                  {chartData.map((item) => (
                    <div className="admin-dashboard-v13__bar-column" key={item.key} title={`${item.label}: ${formatMoney(item.value)} · ${item.count} đơn`}>
                      <div className="admin-dashboard-v13__bar-track">
                        <div
                          className="admin-dashboard-v13__bar"
                          style={{ height: `${item.height}%` }}
                        />
                      </div>
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="admin-card admin-dashboard-v13__operations-card">
              <div className="admin-dashboard-v13__section-heading">
                <div>
                  <span className="admin-dashboard-v13__section-kicker">ACTION CENTER</span>
                  <h2>Cần chú ý</h2>
                  <p>Các trạng thái hiện có trong hệ thống.</p>
                </div>
              </div>
              <a className="admin-dashboard-v13__action-row" href="/admin/orders">
                <span className="admin-dashboard-v13__action-icon is-amber">!</span>
                <span><strong>Đơn cần xử lý</strong><small>Chờ xác nhận hoặc đang xử lý</small></span>
                <b>{metrics.attentionOrders}</b>
                <span className="admin-dashboard-v13__arrow">›</span>
              </a>
              <a className="admin-dashboard-v13__action-row" href="/admin/payments">
                <span className="admin-dashboard-v13__action-icon is-red">₫</span>
                <span><strong>Thanh toán thất bại</strong><small>Đơn có trạng thái thanh toán FAILED</small></span>
                <b>{metrics.failedPayments}</b>
                <span className="admin-dashboard-v13__arrow">›</span>
              </a>
              <a className="admin-dashboard-v13__action-row" href="/admin/products">
                <span className="admin-dashboard-v13__action-icon is-blue">□</span>
                <span><strong>Danh mục sản phẩm</strong><small>{activeProductTotal} sản phẩm đang hoạt động</small></span>
                <b>{productTotal}</b>
                <span className="admin-dashboard-v13__arrow">›</span>
              </a>
              <div className="admin-dashboard-v13__action-footnote">
                Số liệu tổng hợp từ danh sách API hiện có; chưa thay thế báo cáo đối soát tài chính.
              </div>
            </article>
          </section>

          <section className="admin-dashboard-v13__lower-grid">
            <article className="admin-card admin-dashboard-v13__orders-card">
              <div className="admin-dashboard-v13__section-heading">
                <div>
                  <span className="admin-dashboard-v13__section-kicker">LATEST ACTIVITY</span>
                  <h2>Đơn hàng gần đây</h2>
                  <p>6 đơn được tạo gần nhất trên toàn hệ thống.</p>
                </div>
                <a href="/admin/orders" className="admin-dashboard-v13__text-link">Tất cả đơn hàng <span>↗</span></a>
              </div>
              {recentOrders.length === 0 ? (
                <div className="admin-dashboard-v13__empty">Chưa có dữ liệu đơn hàng.</div>
              ) : (
                <div className="admin-dashboard-v13__table-wrap">
                  <table className="admin-table admin-dashboard-v13__table">
                    <thead>
                      <tr>
                        <th>MÃ ĐƠN</th>
                        <th>KHÁCH HÀNG</th>
                        <th>KÊNH</th>
                        <th>GIÁ TRỊ</th>
                        <th>THANH TOÁN</th>
                        <th>TRẠNG THÁI</th>
                        <th>NGÀY TẠO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td className="admin-table-primary">{order.orderNumber}</td>
                          <td>
                            <div className="admin-dashboard-v13__customer">
                              <strong>{order.account.person.fullName || "Khách hàng"}</strong>
                              <span>{order.account.person.email || "—"}</span>
                            </div>
                          </td>
                          <td><span className="admin-dashboard-v13__channel">{order.account.platform === "FRANCHISE" ? "Franchise" : "Member"}</span></td>
                          <td className="admin-table-primary">{formatMoney(order.totalAmount)}</td>
                          <td><span className={`admin-dashboard-v13__badge ${getPaymentClass(order.paymentStatus)}`}>{getPaymentStatusLabel(order.paymentStatus)}</span></td>
                          <td><span className={`admin-dashboard-v13__badge ${getStatusClass(order.status)}`}>{getOrderStatusLabel(order.status)}</span></td>
                          <td className="admin-table-secondary">{formatDate(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>

            <article className="admin-card admin-dashboard-v13__snapshot-card">
              <div className="admin-dashboard-v13__section-heading">
                <div>
                  <span className="admin-dashboard-v13__section-kicker">BUSINESS SNAPSHOT</span>
                  <h2>Toàn cảnh hệ thống</h2>
                  <p>Quy mô các nhóm dữ liệu đang quản lý.</p>
                </div>
              </div>
              <a href="/admin/products" className="admin-dashboard-v13__snapshot-row">
                <span className="admin-dashboard-v13__snapshot-icon">□</span>
                <span><strong>Sản phẩm</strong><small>{activeProductTotal} đang hoạt động</small></span>
                <b>{productTotal}</b>
                <i>›</i>
              </a>
              <a href="/admin/members" className="admin-dashboard-v13__snapshot-row">
                <span className="admin-dashboard-v13__snapshot-icon">♙</span>
                <span><strong>Thành viên</strong><small>{metrics.activeMembers} đang hoạt động</small></span>
                <b>{members.length}</b>
                <i>›</i>
              </a>
              <a href="/admin/franchises" className="admin-dashboard-v13__snapshot-row">
                <span className="admin-dashboard-v13__snapshot-icon">⌂</span>
                <span><strong>Franchise</strong><small>{metrics.activeFranchises} đang hoạt động</small></span>
                <b>{franchises.length}</b>
                <i>›</i>
              </a>
              <a href="/admin/orders" className="admin-dashboard-v13__snapshot-row">
                <span className="admin-dashboard-v13__snapshot-icon">▤</span>
                <span><strong>Đơn hàng</strong><small>{metrics.periodOrders.length} đơn trong kỳ đã chọn</small></span>
                <b>{orders.length}</b>
                <i>›</i>
              </a>
              <div className="admin-dashboard-v13__platform-split">
                <div className="admin-dashboard-v13__split-heading">
                  <strong>Cơ cấu đơn hàng trong kỳ</strong>
                  <span>{metrics.periodOrders.length} đơn</span>
                </div>
                <div className="admin-dashboard-v13__split-track">
                  <span style={{ width: `${metrics.periodOrders.length ? (metrics.memberOrders / metrics.periodOrders.length) * 100 : 0}%` }} />
                  <span style={{ width: `${metrics.periodOrders.length ? (metrics.franchiseOrders / metrics.periodOrders.length) * 100 : 0}%` }} />
                </div>
                <div className="admin-dashboard-v13__split-legend">
                  <span><i className="is-member" />Member <b>{metrics.memberOrders}</b></span>
                  <span><i className="is-franchise" />Franchise <b>{metrics.franchiseOrders}</b></span>
                </div>
              </div>
            </article>
          </section>
        </>
      )}
    </div>
  );
}

export default AdminDashboardPage;
