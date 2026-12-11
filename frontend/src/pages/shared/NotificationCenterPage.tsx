import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getNotificationInbox,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationActor,
  type NotificationItem,
} from "../../services/api/notification.api";
import "./NotificationCenterPage.css";

type Props = { actor: NotificationActor };

function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function NotificationCenterPage({ actor }: Props) {
  const navigate = useNavigate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getNotificationInbox(actor, { unreadOnly: filter === "UNREAD", limit: 50 });
      setItems(data.items);
      setUnreadCount(data.unreadCount);
      setNextCursor(data.nextCursor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải thông báo.");
    } finally {
      setLoading(false);
    }
  }, [actor, filter]);

  useEffect(() => { void load(); }, [load]);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await getNotificationInbox(actor, {
        unreadOnly: filter === "UNREAD",
        limit: 50,
        cursor: nextCursor,
      });
      setItems(current => [...current, ...data.items]);
      setNextCursor(data.nextCursor);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải thêm thông báo.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function markRead(item: NotificationItem) {
    if (item.readAt) {
      if (item.targetUrl) navigate(item.targetUrl);
      return;
    }
    setBusyId(item.id);
    try {
      await markNotificationRead(actor, item.id);
      setItems(current => filter === "UNREAD" ? current.filter(row => row.id !== item.id) : current.map(row => row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row));
      setUnreadCount(value => Math.max(0, value - 1));
      if (item.targetUrl) navigate(item.targetUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật thông báo.");
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    setBusyId("all");
    try {
      await markAllNotificationsRead(actor);
      setItems(current => filter === "UNREAD" ? [] : current.map(item => ({ ...item, readAt: item.readAt ?? new Date().toISOString() })));
      if (filter === "UNREAD") setNextCursor(null);
      setUnreadCount(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật thông báo.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="notification-center">
      <div className="notification-center-heading">
        <div>
          <span className="notification-eyebrow">DENIM ECOSYSTEM</span>
          <h1>Notification Center</h1>
          <p>Theo dõi cập nhật và hoạt động quan trọng trong tài khoản.</p>
        </div>
        <div className="notification-unread-summary">
          <strong>{unreadCount}</strong>
          <span>Chưa đọc</span>
        </div>
      </div>

      <div className="notification-toolbar">
        <div className="notification-filters">
          <button className={filter === "ALL" ? "active" : ""} onClick={() => setFilter("ALL")}>Tất cả</button>
          <button className={filter === "UNREAD" ? "active" : ""} onClick={() => setFilter("UNREAD")}>Chưa đọc</button>
        </div>
        <button className="notification-mark-all" onClick={() => void markAllRead()} disabled={unreadCount === 0 || busyId === "all"}>
          Đánh dấu tất cả đã đọc
        </button>
      </div>

      {error && <div className="notification-error">{error}</div>}
      {loading ? <div className="notification-empty">Đang tải thông báo...</div> :
        items.length === 0 ? <div className="notification-empty"><strong>Chưa có thông báo</strong><span>Các cập nhật quan trọng sẽ xuất hiện tại đây.</span></div> :
        <div className="notification-list">
          {items.map(item => (
            <button key={item.id} className={`notification-item ${item.readAt ? "is-read" : "is-unread"}`} onClick={() => void markRead(item)} disabled={busyId === item.id}>
              <span className="notification-item-marker" />
              <span className="notification-item-content">
                <span className="notification-item-topline"><strong>{item.title}</strong><time>{formatDate(item.createdAt)}</time></span>
                <span className="notification-item-message">{item.message}</span>
                <span className="notification-item-type">{item.type.replaceAll("_", " ")}</span>
              </span>
              <span className="notification-item-arrow">→</span>
            </button>
          ))}
        </div>}
      {nextCursor && !loading && <button className="notification-load-more" onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? "Đang tải..." : "Tải thêm thông báo"}</button>}
      <button className="notification-refresh" onClick={() => void load()}>Làm mới danh sách</button>
    </section>
  );
}
