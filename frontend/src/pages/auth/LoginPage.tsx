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
  const [showPassword, setShowPassword] = useState(false);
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
      <header className="member-login-topbar">
        <Link to="/" className="member-login-logo" aria-label="IconDenim - Trang chủ">
          ICON<span>DENIM</span>
        </Link>
        <div className="member-login-topbar-meta">
          <span className="member-login-secure-label">
            <i className="member-login-status-dot" />
            MEMBER ACCESS
          </span>
          <Link to="/">QUAY LẠI CỬA HÀNG <span aria-hidden="true">↗</span></Link>
        </div>
      </header>

      <section className="member-login-layout" aria-labelledby="member-login-title">
        <aside className="member-login-editorial">
          <div className="member-login-editorial-top">
            <span>THE ICONDENIM MEMBERS CLUB</span>
            <span className="member-login-edition">NO. 01 / 2026</span>
          </div>
          <span className="member-login-stitch member-login-stitch--one" aria-hidden="true" />
          <span className="member-login-stitch member-login-stitch--two" aria-hidden="true" />
          <span className="member-login-orbit" aria-hidden="true" />

          <div className="member-login-editorial-copy">
            <p className="member-login-overline">YOUR STYLE. YOUR STORY.</p>
            <h1 id="member-login-title">
              Denim is
              <br />
              <em>a lifestyle</em><span className="member-login-title-period">.</span>
            </h1>
            <p className="member-login-editorial-description">
              Không chỉ là trang phục. Đó là phong cách bạn lựa chọn và câu chuyện bạn tạo nên mỗi ngày.
            </p>
          </div>

          <div className="member-login-benefits">
            <div className="member-login-benefit">
              <span className="member-login-benefit-index">01</span>
              <div>
                <strong>Trải nghiệm cá nhân</strong>
                <p>Quản lý thông tin và tài khoản thành viên dễ dàng.</p>
              </div>
              <span className="member-login-benefit-mark" aria-hidden="true">↗</span>
            </div>
            <div className="member-login-benefit">
              <span className="member-login-benefit-index">02</span>
              <div>
                <strong>Theo dõi đơn hàng</strong>
                <p>Cập nhật hành trình mua sắm của bạn.</p>
              </div>
              <span className="member-login-benefit-mark" aria-hidden="true">↗</span>
            </div>
            <div className="member-login-benefit">
              <span className="member-login-benefit-index">03</span>
              <div>
                <strong>Đặc quyền thành viên</strong>
                <p>Kết nối với những trải nghiệm từ IconDenim.</p>
              </div>
              <span className="member-login-benefit-mark" aria-hidden="true">↗</span>
            </div>
          </div>

          <div className="member-login-editorial-bottom">
            <span>ICONDENIM — EST. 2026</span>
            <span>DENIM, MADE PERSONAL.</span>
          </div>
        </aside>

        <div className="member-login-form-panel">
          <div className="member-login-form-intro">
            <div className="member-login-step-label">
              <span className="member-login-step-number">01</span>
              <span>MEMBER ACCOUNT</span>
              <i className="member-login-step-line" />
            </div>
            <h2>Chào mừng trở lại.</h2>
            <p>Đăng nhập để tiếp tục hành trình cùng IconDenim.</p>
          </div>

          {registered && (
            <div className="member-login-success" role="status">
              <span aria-hidden="true">✓</span>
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
              <div className="member-login-password-control">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  disabled={loading}
                />
                <button
                  className="member-login-password-toggle"
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPassword}
                  disabled={loading}
                >
                  {showPassword ? "ẨN" : "HIỆN"}
                </button>
              </div>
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
              {loading && <span className="member-login-button-spinner" aria-hidden="true" />}
            </button>
          </form>

          <div className="member-login-alternatives">
            <p>Chưa có tài khoản? <Link to="/register">Tạo tài khoản <span aria-hidden="true">↗</span></Link></p>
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
