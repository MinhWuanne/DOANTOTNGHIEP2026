# MOCKBANK 2.0 — ACCEPTANCE TEST PLAN

## Scope and safety

MockBank 2.0 is an internal bank simulator only. It does not connect to a real bank, initiate real transfers, or represent real money.

All MockBank API routes now live under `/admin/mockbank/*` and are protected by Admin authentication and the Payments permission group. The standalone `/admin/mockbank` page is restricted to Admin users. Admin write operations are also captured by the existing Admin audit-log hook.

No database migration is required for this phase.

## 1. Access control

1. Open `/admin/mockbank` while signed out or signed in as a Member/Franchise.
   - Expected: access is denied or redirected to the Admin login.
2. Sign in as an Admin and open `/admin/mockbank`.
   - Expected: MockBank 2.0 dashboard loads.
3. Call any `/admin/mockbank/*` endpoint without an Admin bearer token.
   - Expected: HTTP 401.
4. Call a write endpoint with an Admin lacking Payments approval permission.
   - Expected: HTTP 403.

## 2. Account management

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

## 3. Simulated deposits

1. Deposit a positive whole-number VND amount into an ACTIVE account.
   - Expected: balance increases and a DEPOSIT ledger row is created.
2. Try zero, negative, decimal, non-numeric, or out-of-range amounts.
   - Expected: rejected; balance unchanged.
3. Verify the UI clearly identifies deposits as artificial test funding, not an incoming real-bank transfer.

## 4. Simulated transfers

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

## 5. Ledger and refresh

1. Filter transaction history by a specific bank account.
2. Filter by all accounts.
3. Refresh after deposit, transfer, lock and unlock.
   - Expected: current balances, statuses and transaction rows are reflected.
4. Confirm transfer rows show either a linked payment instruction or "Chưa đối soát"; deposit rows show "Không áp dụng".

## 6. Build verification

From the project root:

```powershell
git pull --ff-only origin release/v1.3.0
npm run build

cd frontend
npm run build
cd ..
```

Build and runtime acceptance must be completed locally before this phase is accepted.
