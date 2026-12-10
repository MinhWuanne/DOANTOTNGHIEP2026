import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { getAccessToken, saveAuthSession } from "../../utils/auth";
import { loginMember } from "../../services/api/auth.api";
import type { LoginInput } from "../../services/api/auth.api";

import "./LoginPage.css";

function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const registered = (
    location.state as { registered?: boolean } | null
  )?.registered;

  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const accessToken = getAccessToken("MEMBER");

    if (accessToken) {
      navigate("/member", { replace: true });
      return;
    }

    setCheckingSession(false);
  }, [navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Chỉ kiểm tra phiên MEMBER, không ảnh hưởng vai trò khác.
      const accessToken = getAccessToken("MEMBER");

      if (accessToken) {
        navigate("/member", { replace: true });
        return;
      }

      const normalizedIdentifier = identifier.trim();

      if (!normalizedIdentifier) {
        setError("Vui lòng nhập email hoặc số điện thoại.");
        return;
      }

      // Gửi đúng trường mà backend yêu cầu: email hoặc phone.
      const input: LoginInput = normalizedIdentifier.includes("@")
        ? { email: normalizedIdentifier, password }
        : { phone: normalizedIdentifier, password };

      const result = await loginMember(input);
      saveAuthSession(result.accessToken, "MEMBER");
      navigate("/member", { replace: true });
    } catch (error) {
      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("LOGIN_FAILED");
      }
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="member-login-page member-login-page--checking">
        <div className="member-login-loading">
          <span className="member-login-spinner" />
          <p>Đang kiểm tra phiên đăng nhập...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="member-login-page">
      <div className="member-login-watermark" aria-hidden="true">DENIM</div>

      <header className="member-login-topbar">
        <Link
          to="/"
          className="member-login-logo"
          aria-label="IconDenim - Trang chủ"
        >
          ICON<span>DENIM</span>
        </Link>

        <div className="member-login-topbar-meta">
          <span>MEMBER ACCESS</span>
          <span className="member-login-topbar-dot" />
          <Link to="/">QUAY LẠI CỬA HÀNG</Link>
        </div>
      </header>

      <section className="member-login-main" aria-labelledby="member-login-title">
        <div className="member-login-intro">
          <p className="member-login-eyebrow">THE ICONDENIM MEMBERS CLUB</p>
          <h1 id="member-login-title">
            Chào mừng
            <br />
            <em>trở lại.</em>
          </h1>
          <p className="member-login-description">
            Đăng nhập tài khoản để tiếp tục khám phá và quản lý trải nghiệm mua sắm của bạn.
          </p>
        </div>

        <div className="member-login-form-wrap">
          <div className="member-login-form-heading">
            <span>01 / ACCOUNT</span>
            <span>ĐĂNG NHẬP</span>
          </div>

          {registered && (
            <div className="member-login-success" role="status">
              Đăng ký thành công. Vui lòng đăng nhập.
            </div>
          )}

          <form className="member-login-form" onSubmit={handleSubmit}>
            <div className="member-login-field">
              <label htmlFor="identifier">EMAIL HOẶC SỐ ĐIỆN THOẠI</label>
              <input
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                placeholder="Nhập email hoặc số điện thoại"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="member-login-field">
              <label htmlFor="password">MẬT KHẨU</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={loading}
              />
            </div>

            {error && (
              <div className="member-login-error" role="alert">
                <span className="member-login-error-icon">!</span>
                <p>Đăng nhập thất bại: {error}</p>
              </div>
            )}

            <button className="member-login-submit" type="submit" disabled={loading}>
              <span>{loading ? "ĐANG ĐĂNG NHẬP..." : "ĐĂNG NHẬP TÀI KHOẢN"}</span>
              {!loading && <span className="member-login-submit-arrow" aria-hidden="true">↗</span>}
            </button>
          </form>

          <div className="member-login-alternatives">
            <p>Chưa có tài khoản? <Link to="/register">Tạo tài khoản</Link></p>
            <p><Link to="/">Tiếp tục mua sắm với tư cách khách</Link></p>
          </div>
        </div>
      </section>

      <footer className="member-login-footer">
        <span>© {new Date().getFullYear()} ICONDENIM</span>
        <span>DENIM, MADE PERSONAL.</span>
      </footer>
    </main>
  );
}

export default LoginPage;
