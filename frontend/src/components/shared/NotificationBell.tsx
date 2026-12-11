import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getAccessToken } from "../../utils/auth";
import { getNotificationInbox, type NotificationActor } from "../../services/api/notification.api";
import "./NotificationBell.css";

type Props = { actor: NotificationActor };

export default function NotificationBell({ actor }: Props) {
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  const [available, setAvailable] = useState(false);

  const refresh = useCallback(async () => {
    if (!getAccessToken(actor)) {
      setAvailable(false);
      setCount(0);
      return;
    }
    try {
      const inbox = await getNotificationInbox(actor, { limit: 1 });
      setCount(inbox.unreadCount);
      setAvailable(true);
    } catch {
      setAvailable(false);
    }
  }, [actor]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 20000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  if (!available) return null;
  return (
    <button
      type="button"
      className="notification-bell"
      onClick={() => navigate(actor === "ADMIN" ? "/admin/notifications" : actor === "FRANCHISE" ? "/franchise/notifications" : "/member/notifications")}
      aria-label={count > 0 ? `Có ${count} thông báo chưa đọc` : "Mở trung tâm thông báo"}
      title="Notification Center"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      <span>Thông báo</span>
      {count > 0 && <b>{count > 99 ? "99+" : count}</b>}
    </button>
  );
}
