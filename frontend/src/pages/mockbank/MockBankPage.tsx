
import { useCallback, useEffect, useMemo, useState } from "react";
import { BrowserQRCodeReader } from "@zxing/browser";
import {
  createMockBankAccount,
  depositMockBankAccount,
  getMockBankAccounts,
  getMockBankTransactions,
  getMockBankPaymentInstruction,
  transferMockBank,
  updateMockBankAccountStatus,
  loginMockBank,
  logoutMockBank,
} from "../../services/api/mockbank.api";
import type {
  MockBankAccount,
  MockBankOwnerType,
  MockBankTransaction,
  MockBankScannedInstruction,
} from "../../services/api/mockbank.api";
import "./MockBankPage.css";

type ActiveTab = "overview" | "deposit" | "transfer" | "scan" | "history";

const formatMoney = (value: string | number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(value));

const formatDate = (value: string) =>
  new Date(value).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "medium",
  });

function getErrorText(error: unknown) {
  const code = error instanceof Error ? error.message : "UNKNOWN_ERROR";

  const messages: Record<string, string> = {
    BANK_ACCOUNT_ALREADY_EXISTS: "Tài khoản ngân hàng của chủ sở hữu này đã tồn tại.",
    BANK_ACCOUNT_NOT_FOUND: "Không tìm thấy tài khoản ngân hàng.",
    BANK_ACCOUNT_NOT_ACTIVE: "Tài khoản đang không hoạt động.",
    INVALID_BANK_ACCOUNT_STATUS: "Trạng thái tài khoản không hợp lệ.",
    INVALID_AMOUNT: "Số tiền phải lớn hơn 0 và là một giá trị hợp lệ.",
    BANK_SELF_TRANSFER_NOT_ALLOWED: "Không thể chuyển khoản cho chính tài khoản gửi.",
    INSUFFICIENT_BANK_BALANCE: "Số dư không đủ để thực hiện giao dịch.",
    INVALID_BANK_ACCOUNT_ID: "Mã tài khoản không hợp lệ.",
    MOCKBANK_INVALID_RESPONSE: "Máy chủ trả về dữ liệu không hợp lệ.",
    MOCKBANK_AUTHORIZATION_REQUIRED: "Phiên MockBank không hợp lệ. Vui lòng đăng nhập lại.",
    MOCKBANK_SESSION_INVALID: "Phiên MockBank đã hết hạn. Vui lòng đăng nhập lại.",
    PAYMENT_INSTRUCTION_EXPIRED: "Lệnh thanh toán đã hết hạn. Không thực hiện chuyển tiền.",
    PAYMENT_INSTRUCTION_NOT_ACTIVE: "Lệnh thanh toán không còn hiệu lực. Không thực hiện chuyển tiền.",
    PAYMENT_INSTRUCTION_CHANGED: "Thông tin thanh toán đã thay đổi. Hãy quét lại QR trước khi chuyển tiền.",
  };

  return messages[code] || `Giao dịch thất bại: ${code}`;
}

export default function MockBankPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(localStorage.getItem("mockbank_access_token")));
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [accounts, setAccounts] = useState<MockBankAccount[]>([]);
  const [transactions, setTransactions] = useState<MockBankTransaction[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [ownerType, setOwnerType] = useState<MockBankOwnerType>("USER");
  const [ownerAccountId, setOwnerAccountId] = useState("");
  const [depositAccountId, setDepositAccountId] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [depositDescription, setDepositDescription] = useState(
    "Nap tien mo phong",
  );
  const [fromAccountId, setFromAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDescription, setTransferDescription] = useState("");
  const [scannedInstruction, setScannedInstruction] = useState<MockBankScannedInstruction | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState("");

  const loadData = useCallback(async (accountId?: string) => {
    setLoading(true);
    setError("");

    try {
      const [accountData, transactionData] = await Promise.all([
        getMockBankAccounts(),
        getMockBankTransactions(accountId),
      ]);

      setAccounts(accountData);
      setTransactions(transactionData);

      setSelectedAccountId((current) =>
        current && accountData.some((account) => account.id === current)
          ? current
          : accountData[0]?.id || "",
      );

      const activeAccountData = accountData.filter(
        (account) => account.status === "ACTIVE",
      );
      const defaultFromAccount =
        activeAccountData.find((account) => account.ownerType === "USER") ??
        activeAccountData[0];
      const defaultShopAccount =
        activeAccountData.find(
          (account) =>
            account.ownerType === "SHOP" &&
            account.id !== defaultFromAccount?.id,
        ) ??
        activeAccountData.find(
          (account) => account.id !== defaultFromAccount?.id,
        );

      setDepositAccountId((current) =>
        current && activeAccountData.some((account) => account.id === current)
          ? current
          : activeAccountData[0]?.id || "",
      );

      setFromAccountId((current) =>
        current && activeAccountData.some((account) => account.id === current)
          ? current
          : defaultFromAccount?.id || "",
      );

      setToAccountId((current) =>
        current &&
        activeAccountData.some(
          (account) =>
            account.id === current && account.id !== defaultFromAccount?.id,
        )
          ? current
          : defaultShopAccount?.id || "",
      );
    } catch (loadError) {
      setError(getErrorText(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) void loadData();
  }, [isAuthenticated, loadData]);

  // Listen at window level: pasted images are received even when the dropzone
  // itself does not own focus. Only active on the QR scanner tab.
  useEffect(() => {
    if (!isAuthenticated || activeTab !== "scan") return;
    const onPaste = (event: ClipboardEvent) => {
      const clipboardItems = Array.from(event.clipboardData?.items ?? []);
      const image = clipboardItems
        .find((item) => item.type.startsWith("image/"))
        ?.getAsFile() ?? event.clipboardData?.files?.[0] ?? null;

      if (image && image.type.startsWith("image/")) {
        event.preventDefault();
        void handleQrImage(image);
        return;
      }

      const pastedText = event.clipboardData?.getData("text/plain")?.trim();
      if (pastedText?.startsWith("DENIM-MOCKBANK:PAYMENT:")) {
        event.preventDefault();
        void handleQrText(pastedText);
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [isAuthenticated, activeTab]);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    try {
      await loginMockBank({ username: loginUsername.trim(), password: loginPassword });
      setIsAuthenticated(true);
      setLoginPassword("");
    } catch (loginFailure) {
      const code = loginFailure instanceof Error ? loginFailure.message : "MOCKBANK_LOGIN_FAILED";
      setLoginError(code === "MOCKBANK_CREDENTIALS_NOT_CONFIGURED"
        ? "MockBank chưa được cấu hình tài khoản vận hành trên máy chủ."
        : "Tên đăng nhập hoặc mật khẩu MockBank không chính xác.");
    } finally {
      setLoginLoading(false);
    }
  }

  function handleLogout() {
    logoutMockBank();
    setIsAuthenticated(false);
    setAccounts([]);
    setTransactions([]);
  }



  const activeAccounts = useMemo(
    () => accounts.filter((account) => account.status === "ACTIVE"),
    [accounts],
  );

  const totalBalance = useMemo(
    () => accounts.reduce((total, account) => total + Number(account.balance), 0),
    [accounts],
  );

  const selectedAccount = accounts.find(
    (account) => account.id === selectedAccountId,
  );


  async function handleToggleAccountStatus(account: MockBankAccount) {
    const nextStatus = account.status === "ACTIVE" ? "LOCKED" : "ACTIVE";
    const confirmed = window.confirm(
      nextStatus === "LOCKED"
        ? `Khóa tài khoản ${account.accountNumber}? Tài khoản sẽ không thể nạp hoặc chuyển tiền.`
        : `Mở khóa tài khoản ${account.accountNumber}?`,
    );
    if (!confirmed) return;

    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const updated = await updateMockBankAccountStatus(account.id, nextStatus);
      setNotice(`Đã ${nextStatus === "LOCKED" ? "khóa" : "mở khóa"} tài khoản ${updated.accountNumber}.`);
      await loadData(selectedAccountId || undefined);
    } catch (statusError) {
      setError(getErrorText(statusError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);

    try {
      const input: {
        ownerType: MockBankOwnerType;
        ownerAccountId?: string;
      } = { ownerType };

      if (ownerAccountId.trim()) {
        if (!/^[1-9]\d*$/.test(ownerAccountId.trim())) {
          throw new Error("INVALID_BANK_ACCOUNT_ID");
        }
        input.ownerAccountId = ownerAccountId.trim();
      }

      const account = await createMockBankAccount(input);
      setNotice(`Đã tạo tài khoản ${account.accountNumber}.`);
      setOwnerAccountId("");
      setSelectedAccountId(account.id);
      await loadData();
      setActiveTab("overview");
    } catch (createError) {
      setError(getErrorText(createError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeposit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const amount = Number(depositAmount);
    if (!depositAccountId || !Number.isFinite(amount) || amount <= 0) {
      setError("Hãy chọn tài khoản và nhập số tiền nạp lớn hơn 0.");
      return;
    }

    setSubmitting(true);
    try {
      await depositMockBankAccount(depositAccountId, {
        amount,
        description: depositDescription.trim() || undefined,
      });
      setNotice("Nạp tiền mô phỏng thành công.");
      setDepositAmount("");
      await loadData(depositAccountId);
    } catch (depositError) {
      setError(getErrorText(depositError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransfer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const amount = Number(transferAmount);
    if (!fromAccountId || !toAccountId) {
      setError("Hãy chọn tài khoản gửi và tài khoản nhận.");
      return;
    }
    if (fromAccountId === toAccountId) {
      setError("Tài khoản gửi và nhận phải khác nhau.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Số tiền chuyển phải lớn hơn 0.");
      return;
    }

    setSubmitting(true);
    try {
      if (scannedInstruction) {
        const currentInstruction = await getMockBankPaymentInstruction(scannedInstruction.id);
        const remainingAmount = Number(currentInstruction.expectedAmount) - Number(currentInstruction.receivedAmount);
        if (
          currentInstruction.destination.id !== toAccountId ||
          currentInstruction.transferContent !== transferDescription.trim() ||
          amount !== remainingAmount
        ) {
          throw new Error("PAYMENT_INSTRUCTION_CHANGED");
        }
      }

      const transaction = await transferMockBank({
        fromBankAccountId: fromAccountId,
        toBankAccountId: toAccountId,
        amount,
        description: transferDescription.trim() || undefined,
      });

      setNotice(`Chuyển khoản thành công. Mã giao dịch: ${transaction.id}`);
      setScannedInstruction(null);
      setScanError("");
      setTransferAmount("");
      await loadData(fromAccountId);
      setActiveTab("history");
    } catch (transferError) {
      setError(getErrorText(transferError));
    } finally {
      setSubmitting(false);
    }
  }

  async function decodeQrImage(file: File): Promise<string> {
    const Detector = (window as unknown as {
      BarcodeDetector?: new (options?: { formats?: string[] }) => {
        detect(source: ImageBitmap): Promise<Array<{ rawValue: string }>>;
      };
    }).BarcodeDetector;

    // Ưu tiên API native khi có; nếu API không tồn tại hoặc không đọc được,
    // tự động chuyển sang ZXing để không phụ thuộc trình duyệt.
    if (Detector) {
      let bitmap: ImageBitmap | null = null;
      try {
        bitmap = await createImageBitmap(file);
        const detector = new Detector({ formats: ["qr_code"] });
        const codes = await detector.detect(bitmap);
        const raw = codes[0]?.rawValue?.trim();
        if (raw) return raw;
      } catch {
        // Native detector không đọc được ảnh: tiếp tục bằng ZXing.
      } finally {
        bitmap?.close();
      }
    }

    const imageUrl = URL.createObjectURL(file);
    try {
      const reader = new BrowserQRCodeReader();
      const result = await reader.decodeFromImageUrl(imageUrl);
      return result.getText().trim();
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  }

  async function resolveQrPayload(raw: string) {
    const match = raw.trim().match(/^DENIM-MOCKBANK:PAYMENT:([1-9]\\d*)$/i);
    if (!match) throw new Error("QR không đúng định dạng QR thanh toán nội bộ MockBank.");
    const instruction = await getMockBankPaymentInstruction(match[1]);
    const defaultSource = activeAccounts.find(account => account.ownerType === "USER" && account.id !== instruction.destination.id);
    if (!defaultSource) throw new Error("Cần có một tài khoản USER đang hoạt động để chuyển tiền.");
    if (!activeAccounts.some(account => account.id === instruction.destination.id)) {
      throw new Error("Tài khoản nhận trong QR không nằm trong danh sách tài khoản MockBank đang hoạt động.");
    }
    setScannedInstruction(instruction);
    setFromAccountId(defaultSource.id);
    setToAccountId(instruction.destination.id);
    setTransferAmount(String(Math.max(0, Number(instruction.expectedAmount) - Number(instruction.receivedAmount))));
    setTransferDescription(instruction.transferContent);
  }

  function showQrScanError(error: unknown) {
    const code = error instanceof Error ? error.message : "UNKNOWN_ERROR";
    const messages: Record<string, string> = {
      PAYMENT_INSTRUCTION_NOT_FOUND: "Không tìm thấy lệnh thanh toán tương ứng với QR.",
      PAYMENT_INSTRUCTION_NOT_ACTIVE: "Lệnh thanh toán đã được xử lý hoặc không còn hiệu lực.",
      PAYMENT_INSTRUCTION_EXPIRED: "QR đã hết hạn. Thành viên cần tạo lại hướng dẫn thanh toán.",
      ORDER_NOT_PAYABLE: "Đơn hàng không còn đủ điều kiện thanh toán.",
      BANK_ACCOUNT_NOT_ACTIVE: "Tài khoản nhận tiền MockBank hiện không hoạt động.",
    };
    const isDecodeFailure = /notfoundexception|checksum|format|decode|no multi format readers/i.test(code);
    setScanError(
      messages[code] ??
      (isDecodeFailure
        ? "Không đọc được mã QR trong ảnh. Hãy dùng ảnh QR rõ nét, không bị cắt hoặc mờ."
        : code),
    );
  }

  async function handleQrImage(file: File) {
    setScanError("");
    setScannedInstruction(null);
    setScanLoading(true);
    try {
      const raw = await decodeQrImage(file);
      await resolveQrPayload(raw);
    } catch (error) {
      showQrScanError(error);
    } finally {
      setScanLoading(false);
    }
  }

  async function handleQrText(raw: string) {
    setScanError("");
    setScannedInstruction(null);
    setScanLoading(true);
    try {
      await resolveQrPayload(raw);
    } catch (error) {
      showQrScanError(error);
    } finally {
      setScanLoading(false);
    }
  }

  async function handleHistoryFilter(value: string) {
    setSelectedAccountId(value);
    setError("");

    try {
      setTransactions(await getMockBankTransactions(value || undefined));
    } catch (historyError) {
      setError(getErrorText(historyError));
    }
  }

  if (!isAuthenticated) {
    return (
      <main className="mockbank-login-shell">
        <section className="mockbank-login-card">
          <div className="mockbank-brand-mark">MB</div>
          <p className="mockbank-eyebrow">INDEPENDENT SIMULATION ENVIRONMENT</p>
          <h1>MockBank 3.0</h1>
          <p className="mockbank-login-description">Cổng vận hành riêng của ngân hàng mô phỏng. Phiên đăng nhập này độc lập với tài khoản Admin thương mại điện tử.</p>
          <form onSubmit={handleLogin}>
            <label>Tên đăng nhập<input value={loginUsername} onChange={(event) => setLoginUsername(event.target.value)} autoComplete="username" required disabled={loginLoading} /></label>
            <label>Mật khẩu<input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} autoComplete="current-password" required disabled={loginLoading} /></label>
            {loginError && <p className="mockbank-login-error" role="alert">{loginError}</p>}
            <button className="mockbank-button mockbank-button-primary" type="submit" disabled={loginLoading}>{loginLoading ? "ĐANG XÁC THỰC..." : "ĐĂNG NHẬP MOCKBANK"}</button>
          </form>
          <span className="mockbank-login-footnote">Chỉ phục vụ kiểm thử thanh toán · Không kết nối ngân hàng thật</span>
        </section>
      </main>
    );
  }

  return (
    <div className="mockbank-page">
      <header className="mockbank-header">
        <div className="mockbank-brand">
          <div className="mockbank-brand-mark">MB</div>
          <div>
            <p className="mockbank-eyebrow">ENVIRONMENT / SIMULATION</p>
            <h1>MockBank 3.0</h1>
            <p className="mockbank-subtitle">
              Hệ thống ngân hàng mô phỏng độc lập · Chủ động xử lý giao dịch và đối soát
            </p>
          </div>
        </div>
        <div className="mockbank-header-actions">
          <button className="mockbank-button mockbank-button-secondary" type="button" onClick={handleLogout}>Đăng xuất MockBank</button>
          <button
            className="mockbank-button mockbank-button-secondary"
            type="button"
            onClick={() => void loadData(selectedAccountId || undefined)}
            disabled={loading || submitting}
          >
            ↻ Làm mới dữ liệu
          </button>
        </div>
      </header>

      <div className="mockbank-warning">
        <strong>Chế độ mô phỏng</strong>
        <span>
          Giao dịch ở đây không phải giao dịch ngân hàng thật. Chuyển khoản
          thành công chưa đồng nghĩa đơn hàng đã được hệ thống Payment đối soát.
        </span>
      </div>

      {error && (
        <div className="mockbank-alert mockbank-alert-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Đóng thông báo">
            ×
          </button>
        </div>
      )}

      {notice && (
        <div className="mockbank-alert mockbank-alert-success" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Đóng thông báo">
            ×
          </button>
        </div>
      )}

      <section className="mockbank-stats">
        <article className="mockbank-stat-card mockbank-stat-primary">
          <span className="mockbank-stat-label">Tổng số dư mô phỏng</span>
          <strong>{formatMoney(totalBalance)}</strong>
          <span className="mockbank-stat-note">Tổng số dư các tài khoản đang hiển thị</span>
        </article>
        <article className="mockbank-stat-card">
          <span className="mockbank-stat-label">Tổng tài khoản</span>
          <strong>{accounts.length}</strong>
          <span className="mockbank-stat-note">USER và SHOP</span>
        </article>
        <article className="mockbank-stat-card">
          <span className="mockbank-stat-label">Tài khoản hoạt động</span>
          <strong>{activeAccounts.length}</strong>
          <span className="mockbank-stat-note">Có thể thực hiện giao dịch</span>
        </article>
        <article className="mockbank-stat-card">
          <span className="mockbank-stat-label">Giao dịch đã tải</span>
          <strong>{transactions.length}</strong>
          <span className="mockbank-stat-note">Tối đa 100 giao dịch gần nhất</span>
        </article>
      </section>

      <nav className="mockbank-tabs" aria-label="Chức năng MockBank">
        {([
          ["overview", "Tài khoản"],
          ["deposit", "Nạp tiền mô phỏng"],
          ["transfer", "Chuyển khoản"],
          ["scan", "Quét QR thanh toán"],
          ["history", "Lịch sử giao dịch"],
        ] as [ActiveTab, string][]).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            className={activeTab === tab ? "mockbank-tab active" : "mockbank-tab"}
            onClick={() => {
              setActiveTab(tab);
              if (tab !== "scan") setScannedInstruction(null);
              setError("");
              setNotice("");
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {loading && (
        <div className="mockbank-loading">Đang tải dữ liệu MockBank...</div>
      )}

      {!loading && activeTab === "overview" && (
        <section className="mockbank-content-grid">
          <article className="mockbank-panel">
            <div className="mockbank-panel-heading">
              <div>
                <p className="mockbank-eyebrow">BANK ACCOUNTS</p>
                <h2>Danh sách tài khoản</h2>
              </div>
              <span className="mockbank-count">{accounts.length} tài khoản</span>
            </div>

            {accounts.length === 0 ? (
              <div className="mockbank-empty">
                Chưa có tài khoản. Tạo tài khoản mô phỏng ở khung bên cạnh.
              </div>
            ) : (
              <div className="mockbank-account-list">
                {accounts.map((account) => (
                  <button
                    type="button"
                    key={account.id}
                    className={
                      selectedAccountId === account.id
                        ? "mockbank-account-card selected"
                        : "mockbank-account-card"
                    }
                    onClick={() => setSelectedAccountId(account.id)}
                  >
                    <span className="mockbank-account-icon">
                      {account.ownerType === "SHOP" ? "S" : "U"}
                    </span>
                    <span className="mockbank-account-info">
                      <strong>{account.accountNumber}</strong>
                      <small>
                        {account.ownerType} · ID {account.id}
                        {account.ownerAccountId
                          ? ` · Chủ sở hữu ${account.ownerAccountId}`
                          : ""}
                      </small>
                    </span>
                    <span className="mockbank-account-balance">
                      <strong>{formatMoney(account.balance)}</strong>
                      <small className={account.status === "ACTIVE" ? "status-active" : "status-locked"}>
                        {account.status}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {selectedAccount && (
              <div className="mockbank-selected-account">
                <span className="mockbank-eyebrow">TÀI KHOẢN ĐANG CHỌN</span>
                <strong>{selectedAccount.accountNumber}</strong>
                <span>Số dư: {formatMoney(selectedAccount.balance)}</span>
                <span>Loại: {selectedAccount.ownerType}</span>
                <span>Trạng thái: {selectedAccount.status === "ACTIVE" ? "Đang hoạt động" : "Đã khóa"}</span>
                <button
                  type="button"
                  className={`mockbank-button ${selectedAccount.status === "ACTIVE" ? "mockbank-button-danger" : "mockbank-button-primary"}`}
                  disabled={submitting}
                  onClick={() => void handleToggleAccountStatus(selectedAccount)}
                >
                  {selectedAccount.status === "ACTIVE" ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                </button>
              </div>
            )}
          </article>

          <article className="mockbank-panel">
            <div className="mockbank-panel-heading">
              <div>
                <p className="mockbank-eyebrow">NEW ACCOUNT</p>
                <h2>Tạo tài khoản mô phỏng</h2>
              </div>
            </div>
            <form className="mockbank-form" onSubmit={handleCreateAccount}>
              <label>
                Loại tài khoản
                <select
                  value={ownerType}
                  onChange={(event) =>
                    setOwnerType(event.target.value as MockBankOwnerType)
                  }
                >
                  <option value="USER">USER — Tài khoản người dùng</option>
                  <option value="SHOP">SHOP — Tài khoản cửa hàng</option>
                </select>
              </label>
              <label>
                ID chủ sở hữu (không bắt buộc)
                <input
                  value={ownerAccountId}
                  onChange={(event) => setOwnerAccountId(event.target.value)}
                  inputMode="numeric"
                  placeholder="Ví dụ: 12"
                />
                <small>
                  Để trống nếu chỉ cần tạo tài khoản thử nghiệm độc lập.
                </small>
              </label>
              <button
                className="mockbank-button mockbank-button-primary"
                type="submit"
                disabled={submitting}
              >
                {submitting ? "Đang xử lý..." : "+ Tạo tài khoản"}
              </button>
            </form>
          </article>
        </section>
      )}

      {!loading && activeTab === "deposit" && (
        <section className="mockbank-panel mockbank-form-panel">
          <div className="mockbank-panel-heading">
            <div>
              <p className="mockbank-eyebrow">SIMULATED DEPOSIT</p>
              <h2>Nạp tiền vào tài khoản</h2>
              <p>Chỉ sử dụng để tạo số dư thử nghiệm cho MockBank.</p>
            </div>
          </div>
          <form className="mockbank-form" onSubmit={handleDeposit}>
            <label>
              Tài khoản nhận tiền
              <select
                required
                value={depositAccountId}
                onChange={(event) => setDepositAccountId(event.target.value)}
              >
                <option value="">Chọn tài khoản</option>
                {activeAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.accountNumber} — {account.ownerType} — {formatMoney(account.balance)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Số tiền (VND)
              <input
                required
                type="number"
                min="1"
                step="1"
                value={depositAmount}
                onChange={(event) => setDepositAmount(event.target.value)}
                placeholder="Ví dụ: 500000"
              />
            </label>
            <label>
              Nội dung nạp tiền
              <input
                value={depositDescription}
                onChange={(event) => setDepositDescription(event.target.value)}
                maxLength={255}
                placeholder="Nội dung giao dịch"
              />
            </label>
            <button
              className="mockbank-button mockbank-button-primary"
              type="submit"
              disabled={submitting || activeAccounts.length === 0}
            >
              {submitting ? "Đang xử lý..." : "Xác nhận nạp tiền"}
            </button>
          </form>
        </section>
      )}

      {!loading && activeTab === "transfer" && (
        <section className="mockbank-panel mockbank-form-panel">
          <div className="mockbank-panel-heading">
            <div>
              <p className="mockbank-eyebrow">BANK TRANSFER</p>
              <h2>Chuyển khoản nội bộ</h2>
              <p>Hệ thống sẽ ghi nhận giao dịch và cập nhật số dư hai tài khoản.</p>
              <p className="mockbank-inline-note">
                Khi tạo Payment Instruction, hệ thống nhận tiền vào tài khoản SHOP ACTIVE có ID nhỏ nhất. Hãy chọn đúng tài khoản SHOP này để kiểm thử đối soát đơn hàng.
              </p>
            </div>
          </div>
          <form className="mockbank-form" onSubmit={handleTransfer}>
            <label>
              Tài khoản gửi
              <select
                required
                value={fromAccountId}
                onChange={(event) => setFromAccountId(event.target.value)}
              >
                <option value="">Chọn tài khoản gửi</option>
                {activeAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.accountNumber} — {account.ownerType} — {formatMoney(account.balance)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tài khoản nhận
              <select
                required
                value={toAccountId}
                onChange={(event) => setToAccountId(event.target.value)}
              >
                <option value="">Chọn tài khoản nhận</option>
                {activeAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.accountNumber} — {account.ownerType}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Số tiền chuyển (VND)
              <input
                required
                type="number"
                min="1"
                step="1"
                value={transferAmount}
                onChange={(event) => setTransferAmount(event.target.value)}
                placeholder="Ví dụ: 200000"
              />
            </label>
            <label>
              Nội dung chuyển khoản
              <input
                value={transferDescription}
                onChange={(event) => setTransferDescription(event.target.value)}
                maxLength={255}
                placeholder="Ví dụ: Thanh toan DH..."
              />
            </label>
            <button
              className="mockbank-button mockbank-button-primary"
              type="submit"
              disabled={submitting || activeAccounts.length < 2}
            >
              {submitting ? "Đang xử lý..." : "Xác nhận chuyển khoản"}
            </button>
            {activeAccounts.length < 2 && (
              <p className="mockbank-inline-note">
                Cần ít nhất hai tài khoản ACTIVE để thực hiện chuyển khoản.
              </p>
            )}
          </form>
        </section>
      )}

      {!loading && activeTab === "scan" && (
        <section className="mockbank-panel mockbank-form-panel">
          <div className="mockbank-panel-heading">
            <div>
              <p className="mockbank-eyebrow">INTERNAL PAYMENT QR</p>
              <h2>Quét QR thanh toán</h2>
              <p>Dán ảnh bằng Ctrl + V hoặc chọn ảnh QR từ thiết bị. Quét QR chỉ tải thông tin lệnh thanh toán, không tự động chuyển tiền.</p>
            </div>
          </div>
          <div
            className="mockbank-qr-dropzone"
            tabIndex={0}
            onPaste={handleQrPaste}
            onDragOver={event => event.preventDefault()}
            onDrop={event => {
              event.preventDefault();
              const file = event.dataTransfer.files[0];
              if (file?.type.startsWith("image/")) void handleQrImage(file);
              else setScanError("Vui lòng thả tệp ảnh PNG, JPG hoặc WEBP.");
            }}
          >
            <strong>Dán ảnh QR tại đây</strong>
            <span>Bạn có thể nhấn Ctrl + V ở bất kỳ đâu trong trang này, hoặc kéo thả ảnh QR vào đây.</span>
            <label className="mockbank-button mockbank-button-secondary mockbank-qr-upload">
              Chọn ảnh từ thiết bị
              <input type="file" accept="image/*" onChange={event => {
                const file = event.target.files?.[0];
                if (file) void handleQrImage(file);
                event.currentTarget.value = "";
              }} />
            </label>
          </div>
          {scanLoading && <div className="mockbank-loading">Đang đọc QR và kiểm tra lệnh thanh toán...</div>}
          {scanError && <div className="mockbank-alert mockbank-alert-error" role="alert">{scanError}</div>}
          {scannedInstruction && (
            <div className="mockbank-qr-confirm">
              <div className="mockbank-qr-confirm-heading">
                <span>ĐÃ ĐỌC QR THÀNH CÔNG</span>
                <strong>Đơn hàng {scannedInstruction.order.orderNumber}</strong>
              </div>
              <div className="mockbank-qr-details">
                <div><span>Tài khoản nhận</span><strong>{scannedInstruction.destination.accountNumber}</strong></div>
                <div><span>Số tiền còn phải chuyển</span><strong>{formatMoney(Math.max(0, Number(scannedInstruction.expectedAmount) - Number(scannedInstruction.receivedAmount)))}</strong></div>
                <div><span>Nội dung chuyển khoản</span><strong>{scannedInstruction.transferContent}</strong></div>
                <div><span>Hạn thanh toán</span><strong>{formatDate(scannedInstruction.expiresAt)}</strong></div>
              </div>
              <form className="mockbank-form" onSubmit={handleTransfer}>
                <label>
                  Tài khoản USER dùng để chuyển
                  <select required value={fromAccountId} onChange={event => setFromAccountId(event.target.value)}>
                    {activeAccounts.filter(account => account.ownerType === "USER" && account.id !== scannedInstruction.destination.id).map(account => (
                      <option key={account.id} value={account.id}>{account.accountNumber} — {account.ownerType} — {formatMoney(account.balance)}</option>
                    ))}
                  </select>
                </label>
                <div className="mockbank-qr-confirm-warning">
                  Kiểm tra kỹ tài khoản gửi, tài khoản nhận, số tiền và nội dung. Giao dịch chỉ thực hiện khi bạn nhấn xác nhận bên dưới.
                </div>
                <button className="mockbank-button mockbank-button-primary" type="submit" disabled={submitting || scanLoading}>
                  {submitting ? "ĐANG XỬ LÝ..." : "XÁC NHẬN CHUYỂN TIỀN"}
                </button>
                <button className="mockbank-button mockbank-button-secondary" type="button" disabled={submitting} onClick={() => { setScannedInstruction(null); setScanError(""); }}>
                  Hủy thông tin QR
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      {!loading && activeTab === "history" && (
        <section className="mockbank-panel">
          <div className="mockbank-panel-heading mockbank-history-heading">
            <div>
              <p className="mockbank-eyebrow">TRANSACTION LEDGER</p>
              <h2>Lịch sử giao dịch</h2>
              <p>Hiển thị tối đa 100 giao dịch gần nhất.</p>
            </div>
            <label className="mockbank-filter">
              Lọc theo tài khoản
              <select
                value={selectedAccountId}
                onChange={(event) => void handleHistoryFilter(event.target.value)}
              >
                <option value="">Tất cả tài khoản</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.accountNumber}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {transactions.length === 0 ? (
            <div className="mockbank-empty">Chưa có giao dịch phù hợp.</div>
          ) : (
            <div className="mockbank-table-wrap">
              <table className="mockbank-table">
                <thead>
                  <tr>
                    <th>Mã giao dịch</th>
                    <th>Loại</th>
                    <th>Tài khoản gửi</th>
                    <th>Tài khoản nhận</th>
                    <th>Số tiền</th>
                    <th>Nội dung</th>
                    <th>Đối soát</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={transaction.id}>
                      <td>#{transaction.id}</td>
                      <td>
                        <span className={`mockbank-type-badge type-${transaction.type.toLowerCase()}`}>
                          {transaction.type}
                        </span>
                      </td>
                      <td>{transaction.fromBankAccount?.accountNumber || "—"}</td>
                      <td>{transaction.toBankAccount?.accountNumber || "—"}</td>
                      <td className="mockbank-amount">{formatMoney(transaction.amount)}</td>
                      <td>{transaction.description || "—"}</td>
                      <td>
                        {transaction.type !== "TRANSFER" ? (
                          <span className="mockbank-reconciliation-pill is-neutral">Không áp dụng</span>
                        ) : (
                          <span className={`mockbank-reconciliation-pill ${transaction.paymentInstructionId ? "is-matched" : "is-pending"}`}>
                            {transaction.paymentInstructionId ? `Đã đối soát #${transaction.paymentInstructionId}` : "Chưa đối soát"}
                          </span>
                        )}
                      </td>
                      <td>{formatDate(transaction.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <footer className="mockbank-footer">
        <span>MockBank · Môi trường kiểm thử nội bộ</span>
        <span>Không thực hiện giao dịch ngân hàng thật</span>
      </footer>
    </div>
  );
}
