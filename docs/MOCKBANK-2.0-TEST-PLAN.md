# MOCKBANK 2.0 — ACCEPTANCE TEST PLAN

## Scope and safety

MockBank 2.0 is an internal bank simulator only. It does not connect to a real bank, initiate real transfers, or represent real money.

MockBank is a separate business actor inside the same repository and deployment. Its UI is available at `/mockbank`, outside the Admin layout and sidebar. It has its own operator login and JWT session, configured through `MOCKBANK_OPERATOR_USERNAME`, `MOCKBANK_OPERATOR_PASSWORD`, and `MOCKBANK_JWT_SECRET` (minimum 32 characters). Its API routes live under `/mockbank/*`; they do not use Admin authentication, Admin RBAC, or Admin audit-log ownership. The ecommerce system communicates with MockBank only through the payment/reconciliation boundary.

No database migration is required for this phase.

## 1. Independent operator access\n\n1. Configure the three MockBank environment variables on the backend.\n2. Open `/mockbank`; verify it is not inside AdminLayout and does not appear in Admin Sidebar.\n3. Sign in using the configured MockBank operator credentials.\n4. Sign out and verify the MockBank session is cleared.\n5. Call `/mockbank/accounts` without a MockBank bearer token.\n   - Expected: HTTP 401.\n6. Call `/mockbank/auth/login` with invalid credentials.\n   - Expected: HTTP 401.\n7. Verify Admin credentials alone cannot access MockBank API.\n\n## 2. Access control

1. Open `/mockbank` while signed out or signed in as a Member/Franchise.
   - Expected: access is denied or redirected to the Admin login.
2. Sign in as an Admin and open `/mockbank`.
   - Expected: MockBank 2.0 dashboard loads.
3. Call any `/mockbank/*` endpoint without an Admin bearer token.
   - Expected: HTTP 401.
4. Call a write endpoint with an Admin lacking Payments approval permission.
   - Expected: HTTP 403.

## 3. Account management

1. Create a USER account with no owner ID.
2. Create a SHOP account with no owner ID.
3. Create an account linked to a valid owner account ID.
4. Try creating a second bank account for the same owner.
   - Expected: duplicate owner account is rejected.
5. Select an account and lock it.
   - Expected: status becomes LOCKED.
6. Try depositing into the locked account.
   - Expected: rejected; balance unchanged.
7. Try sending from or transferring to a locked account.
   - Expected: rejected; both balances unchanged.
8. Unlock the account and retry a valid transfer.
   - Expected: transfer succeeds.

## 4. Simulated deposits

1. Deposit a positive whole-number VND amount into an ACTIVE account.
   - Expected: balance increases and a DEPOSIT ledger row is created.
2. Try zero, negative, decimal, non-numeric, or out-of-range amounts.
   - Expected: rejected; balance unchanged.
3. Verify the UI clearly identifies deposits as artificial test funding, not an incoming real-bank transfer.

## 5. Simulated transfers

1. Transfer a valid amount between two ACTIVE accounts.
   - Expected: sender is debited, receiver is credited, and one TRANSFER row is created.
2. Try transferring to the same account.
   - Expected: rejected.
3. Try transferring more than the sender balance.
   - Expected: rejected; no negative balance.
4. Try zero, negative, decimal, non-numeric, or out-of-range amounts.
   - Expected: rejected.
5. Run two concurrent transfers that together exceed the sender's balance.
   - Expected: database-side balance guard prevents overspending.
6. Transfer to the configured SHOP bank account using the exact payment instruction reference and amount. The Payment service currently selects the lowest-ID ACTIVE SHOP account; ensure the selected MockBank receiver is that account.
   - Expected: the Payment service can automatically reconcile it and the transaction row shows the linked instruction.
7. Repeat with an incorrect transfer reference or incorrect amount.
   - Expected: the bank transfer remains visible in the MockBank ledger, but it is not falsely marked as reconciled. Admin can inspect it in the Payment reconciliation workspace.

## 6. Ledger and refresh

1. Filter transaction history by a specific bank account.
2. Filter by all accounts.
3. Refresh after deposit, transfer, lock and unlock.
   - Expected: current balances, statuses and transaction rows are reflected.
4. Confirm transfer rows show either a linked payment instruction or "Chưa đối soát"; deposit rows show "Không áp dụng".

## 7. Build verification

From the project root:

```powershell
git pull --ff-only origin release/v1.3.0
npm run build

cd frontend
npm run build
cd ..
```

Build and runtime acceptance must be completed locally before this phase is accepted.
\n\n### Backend environment configuration\n\nAdd these values to the backend environment (do not commit real secrets):\n\n```env\nMOCKBANK_OPERATOR_USERNAME=mockbank_operator\nMOCKBANK_OPERATOR_PASSWORD=replace_with_a_strong_unique_password\nMOCKBANK_JWT_SECRET=replace_with_a_random_secret_at_least_32_characters\n```\n