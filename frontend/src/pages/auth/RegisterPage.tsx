import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { registerMember } from "../../services/api/auth.api";
import type { RegisterInput } from "../../services/api/auth.api";

import "./RegisterPage.css";

function RegisterPage() {
  const [searchParams] = useSearchParams();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [inviteCode, setInviteCode] = useState(
    () => searchParams.get("affiliateCode")?.trim() ?? "",
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const navigate = useNavigate();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim() && !phone.trim()) {
      setError("Vui lòng nhập email hoặc số điện thoại.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);

    try {
      const input: RegisterInput = {
        fullName: fullName.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        password,
        inviteCode: inviteCode.trim() || undefined,
      };

      await registerMember(input);

      navigate("/login", {
        replace: true,
        state: { registered: true },
      });
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "REGISTER_FAILED",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="member-register-page">
      <header className="member-register-topbar">
        <Link
          to="/"
          className="member-register-logo"
          aria-label="IconDenim - Trang chủ"
        >
          ICON<span>DENIM</span>
        </Link>

        <div className="member-register-topbar-meta">
          <span className="member-register-secure-label">
            <span className="member-register-status-dot" />
            MEMBER ACCOUNT
          </span>
          <Link to="/">QUAY LẠI CỬA HÀNG <span aria-hidden="true">↗</span></Link>
        </div>
      </header>

      <section className="member-register-layout" aria-labelledby="member-register-title">
        <aside className="member-register-editorial">
          <div className="member-register-editorial-top">
            <span className="member-register-kicker">ICON DENIM / MEMBERSHIP</span>
            <span className="member-register-edition">EST. 2026</span>
          </div>

          <div className="member-register-editorial-copy">
            <p className="member-register-overline">YOUR EVERYDAY, REDEFINED</p>
            <h1 id="member-register-title">
              Denim
              <br />
              <em>is a</em>
              <br />
              lifestyle<span className="member-register-title-period">.</span>
            </h1>
            <p className="member-register-editorial-description">
              Một tài khoản. Một trải nghiệm mua sắm liền mạch.
              Lưu lại lựa chọn của bạn và luôn chủ động với mỗi đơn hàng.
            </p>
          </div>

          <div className="member-register-benefits">
            <div className="member-register-benefit">
              <span className="member-register-benefit-index">01</span>
              <div>
                <strong>The personal edit</strong>
                <p>Lưu thông tin và lựa chọn mua sắm của bạn.</p>
              </div>
              <span className="member-register-benefit-mark" aria-hidden="true">↗</span>
            </div>
            <div className="member-register-benefit">
              <span className="member-register-benefit-index">02</span>
              <div>
                <strong>Order, in control</strong>
                <p>Theo dõi trạng thái đơn hàng thuận tiện hơn.</p>
              </div>
              <span className="member-register-benefit-mark" aria-hidden="true">↗</span>
            </div>
            <div className="member-register-benefit">
              <span className="member-register-benefit-index">03</span>
              <div>
                <strong>Made for members</strong>
                <p>Cập nhật những thông tin dành riêng cho thành viên.</p>
              </div>
              <span className="member-register-benefit-mark" aria-hidden="true">↗</span>
            </div>
          </div>

          <div className="member-register-editorial-bottom">
            <span>AUTHENTIC DENIM CULTURE</span>
            <span>01 — 03</span>
          </div>
          <div className="member-register-stitch member-register-stitch--one" aria-hidden="true" />
          <div className="member-register-stitch member-register-stitch--two" aria-hidden="true" />
          <div className="member-register-orbit" aria-hidden="true" />
        </aside>

        <div className="member-register-form-panel">
          <div className="member-register-form-intro">
            <div className="member-register-step-label">
              <span className="member-register-step-number">01</span>
              <span>CREATE YOUR ACCOUNT</span>
              <span className="member-register-step-line" />
            </div>
            <h2>Tạo tài khoản</h2>
            <p>Điền thông tin bên dưới để bắt đầu trải nghiệm IconDenim.</p>
          </div>

          <form className="member-register-form" onSubmit={handleSubmit}>
            <section className="member-register-form-section" aria-labelledby="register-personal-heading">
              <div className="member-register-section-heading">
                <h3 id="register-personal-heading">Thông tin cá nhân</h3>
                <span>PERSONAL DETAILS</span>
              </div>

              <div className="member-register-field">
                <label htmlFor="register-fullName">Họ và tên <span>*</span></label>
                <input
                  id="register-fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Ví dụ: Nguyễn Văn An"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <div className="member-register-contact-grid">
                <div className="member-register-field">
                  <label htmlFor="register-email">Email</label>
                  <input
                    id="register-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@email.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={loading}
                  />
                </div>

                <div className="member-register-field">
                  <label htmlFor="register-phone">Số điện thoại</label>
                  <input
                    id="register-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="09xx xxx xxx"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>
              <p className="member-register-hint">
                <span aria-hidden="true">ⓘ</span>
                Bạn chỉ cần cung cấp email hoặc số điện thoại.
              </p>
            </section>

            <section className="member-register-form-section member-register-security" aria-labelledby="register-security-heading">
              <div className="member-register-section-heading">
                <h3 id="register-security-heading">Bảo mật tài khoản</h3>
                <span>SECURITY</span>
              </div>

              <div className="member-register-password-grid">
                <div className="member-register-field">
                  <label htmlFor="register-password">Mật khẩu <span>*</span></label>
                  <input
                    id="register-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Tạo mật khẩu"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    disabled={loading}
                  />
                </div>

                <div className="member-register-field">
                  <label htmlFor="register-confirmPassword">Xác nhận mật khẩu <span>*</span></label>
                  <input
                    id="register-confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Nhập lại mật khẩu"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <button
                className="member-register-password-toggle"
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-pressed={showPassword}
                disabled={loading}
              >
                <span className="member-register-eye" aria-hidden="true">{showPassword ? "◉" : "◎"}</span>
                {showPassword ? "ẨN MẬT KHẨU" : "HIỂN THỊ MẬT KHẨU"}
              </button>
            </section>

            <details
              className="member-register-referral"
              open={Boolean(searchParams.get("affiliateCode"))}
            >
              <summary>
                <span>Mã giới thiệu <small>(không bắt buộc)</small></span>
                <span className="member-register-referral-plus" aria-hidden="true">+</span>
              </summary>
              <div className="member-register-field">
                <label htmlFor="register-inviteCode">Mã giới thiệu</label>
                <input
                  id="register-inviteCode"
                  name="inviteCode"
                  type="text"
                  autoComplete="off"
                  placeholder="Nhập mã nếu bạn có"
                  value={inviteCode}
                  onChange={(event) => setInviteCode(event.target.value)}
                  disabled={loading}
                />
              </div>
            </details>

            {error && (
              <div className="member-register-error" role="alert">
                <span className="member-register-error-icon">!</span>
                <p>{error}</p>
              </div>
            )}

            <button
              className="member-register-submit"
              type="submit"
              disabled={loading}
            >
              <span>{loading ? "ĐANG TẠO TÀI KHOẢN..." : "TẠO TÀI KHOẢN"}</span>
              <span className="member-register-submit-arrow" aria-hidden="true">
                {loading ? "…" : "↗"}
              </span>
            </button>
            <p className="member-register-terms">
              Bằng việc đăng ký, bạn đồng ý với các chính sách và điều khoản của IconDenim.
            </p>
          </form>

          <div className="member-register-alternatives">
            <span>ĐÃ CÓ TÀI KHOẢN?</span>
            <Link to="/login">Đăng nhập <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </section>

      <footer className="member-register-footer">
        <span>© {new Date().getFullYear()} ICONDENIM</span>
        <span>DENIM, MADE PERSONAL.</span>
        <Link to="/">TRỞ VỀ CỬA HÀNG ↗</Link>
      </footer>
    </main>
  );
}

export default RegisterPage;
