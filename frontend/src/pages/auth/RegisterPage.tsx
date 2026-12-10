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
      <div className="member-register-watermark" aria-hidden="true">DENIM</div>

      <header className="member-register-topbar">
        <Link
          to="/"
          className="member-register-logo"
          aria-label="IconDenim - Trang chủ"
        >
          ICON<span>DENIM</span>
        </Link>

        <div className="member-register-topbar-meta">
          <span>MEMBERS CLUB</span>
          <span className="member-register-topbar-dot" />
          <Link to="/">QUAY LẠI CỬA HÀNG</Link>
        </div>
      </header>

      <section className="member-register-main" aria-labelledby="member-register-title">
        <div className="member-register-intro">
          <p className="member-register-eyebrow">THE ICONDENIM MEMBERS CLUB</p>
          <h1 id="member-register-title">
            Bắt đầu
            <br />
            <em>phong cách riêng.</em>
          </h1>
          <p className="member-register-description">
            Tạo tài khoản IconDenim để theo dõi đơn hàng và tận hưởng trải nghiệm mua sắm của bạn.
          </p>
        </div>

        <div className="member-register-form-wrap">
          <div className="member-register-form-heading">
            <span>01 / YOUR DETAILS</span>
            <span>ĐĂNG KÝ THÀNH VIÊN</span>
          </div>

          <form className="member-register-form" onSubmit={handleSubmit}>
            <div className="member-register-field">
              <label htmlFor="register-fullName">HỌ VÀ TÊN</label>
              <input
                id="register-fullName"
                name="fullName"
                type="text"
                autoComplete="name"
                placeholder="Nhập họ và tên"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="member-register-contact-grid">
              <div className="member-register-field">
                <label htmlFor="register-email">EMAIL</label>
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="example@email.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={loading}
                />
              </div>

              <div className="member-register-field">
                <label htmlFor="register-phone">SỐ ĐIỆN THOẠI</label>
                <input
                  id="register-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Nhập số điện thoại"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <p className="member-register-hint">
              Vui lòng cung cấp ít nhất email hoặc số điện thoại.
            </p>

            <div className="member-register-field">
              <label htmlFor="register-password">MẬT KHẨU</label>
              <input
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Tạo mật khẩu"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="member-register-field">
              <label htmlFor="register-confirmPassword">XÁC NHẬN MẬT KHẨU</label>
              <input
                id="register-confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="member-register-field">
              <label htmlFor="register-inviteCode">
                MÃ GIỚI THIỆU
                <span className="member-register-optional"> — KHÔNG BẮT BUỘC</span>
              </label>
              <input
                id="register-inviteCode"
                name="inviteCode"
                type="text"
                autoComplete="off"
                placeholder="Nhập mã giới thiệu nếu có"
                value={inviteCode}
                onChange={(event) => setInviteCode(event.target.value)}
                disabled={loading}
              />
            </div>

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
              {!loading && (
                <span className="member-register-submit-arrow" aria-hidden="true">↗</span>
              )}
            </button>
          </form>

          <div className="member-register-alternatives">
            <p>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
            <p><Link to="/">Tiếp tục mua sắm với tư cách khách</Link></p>
          </div>
        </div>
      </section>

      <footer className="member-register-footer">
        <span>© {new Date().getFullYear()} ICONDENIM</span>
        <span>DENIM, MADE PERSONAL.</span>
      </footer>
    </main>
  );
}

export default RegisterPage;
