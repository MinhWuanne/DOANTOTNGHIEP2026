# Notification Center + MockBank QR 3.0 — Acceptance Plan

Branch: `release/v1.3.0`

## 1. Database and build
- [ ] Pull latest branch.
- [ ] Run Prisma migration deploy and generate.
- [ ] Backend TypeScript build passes.
- [ ] Frontend TypeScript/Vite build passes.

## 2. Notification Center — all three actors
- [ ] Member opens `/member/notifications`.
- [ ] Admin opens `/admin/notifications`.
- [ ] Franchise opens `/franchise/notifications`.
- [ ] Each actor sees only their own recipient-scoped notifications.
- [ ] Bell count appears in each signed-in portal and refreshes periodically.
- [ ] New notification appears without a manual page reload after the next poll.
- [ ] Clicking unread notification marks it read and follows its target page.
- [ ] "Đánh dấu tất cả đã đọc" updates the unread count.
- [ ] "Chưa đọc" filter and "Tải thêm thông báo" work.
- [ ] Log in as another actor and confirm notifications do not cross accounts.

## 3. Notification event checks
- [ ] New Member order sends notification to its Member and active Admin accounts.
- [ ] New Franchise order (if the platform flow creates one) is routed to the Franchise account, not a Member account.
- [ ] Order confirmed / processing / shipping updates notify the owning Member or Franchise.
- [ ] Order cancelled notifies the owner and Admin accounts.
- [ ] COD order delivered records payment and sends COD collection notification.
- [ ] Paid order delivered sends Loyalty points notification only if points were actually earned.
- [ ] New commission sends notification to its beneficiary.
- [ ] Commission payment sends wallet-credit notification to its beneficiary.
- [ ] Bank transfer order reconciliation sends payment success notification after the transaction commits.
- [ ] Wallet top-up reconciliation sends wallet credit notification after commit.
- [ ] New wallet withdrawal request notifies its Member/Franchise owner and active Admin accounts.
- [ ] New complaint notifies the customer and assigned Admin.
- [ ] New return request notifies Member and Admin.
- [ ] Rejected return request notifies Member.
- [ ] Approved/refunded return request notifies Member and links to the wallet.

## 4. Member checkout — internal MockBank QR
- [ ] Place an order using BANK_TRANSFER.
- [ ] Payment instruction displays destination account, exact amount, transfer content and expiry.
- [ ] QR image is shown and encodes only `DENIM-MOCKBANK:PAYMENT:<instructionId>`.
- [ ] Copy transfer content works.
- [ ] Checkout polls order payment state.
- [ ] Before reconciliation, order remains unpaid.
- [ ] After a successful MockBank transfer and reconciliation, checkout reflects PAID.

## 5. MockBank QR scanner
- [ ] Log in to the standalone MockBank operator portal.
- [ ] Open "Quét QR thanh toán".
- [ ] Paste a copied QR image using Ctrl + V.
- [ ] Upload a QR image from the device.
- [ ] Invalid/non-MockBank QR is rejected.
- [ ] Expired instruction is rejected.
- [ ] Cancelled/paid instruction is rejected.
- [ ] Destination must be an active SHOP account known to MockBank.
- [ ] Source must be an active USER account.
- [ ] Scanner shows order, destination, amount, transfer content and expiry before transfer.
- [ ] Scanning alone does not move money or mark the order paid.
- [ ] Explicit confirmation transfers the exact amount and exact reference.
- [ ] Bank transaction is recorded in the ledger.
- [ ] Existing reconciliation service claims the bank transaction once and marks the order PAID.
- [ ] Repeat scan/transfer does not double-charge or double-settle.
- [ ] Insufficient source balance fails without changing either account balance.
- [ ] Wrong amount/reference or inactive account does not settle the order.

## 6. Important boundaries
- MockBank remains a standalone simulation actor with its own login and token.
- QR contains an opaque internal payment instruction identifier only; it is not VietQR and does not connect to a real bank.
- QR scan is read-only. Money moves only after the operator confirms the transfer.
- Existing exact-reference, exact-amount, recipient, expiry and duplicate-reconciliation safeguards remain authoritative.
