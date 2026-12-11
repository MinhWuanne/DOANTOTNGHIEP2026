# BANK RECONCILIATION 2.0 — TEST PLAN

## Scope

This phase upgrades the existing MockBank-to-PaymentInstruction reconciliation flow. It does not connect to a real bank and does not include the separate MockBank 2.0 simulation upgrade.

## Automatic reconciliation

1. Create an order with BANK_TRANSFER and generate its payment instruction.
2. Transfer the exact amount to the instruction's receiving SHOP bank account using the transfer reference. Automatic matching normalizes Unicode form, letter case and repeated whitespace.
3. Expected:
   - BankTransaction.paymentInstructionId is populated.
   - PaymentInstruction becomes COMPLETED.
   - Order paymentStatus becomes PAID.
   - Order status advances to PROCESSING.
   - Repeating reconciliation cannot credit or settle the same transaction again.

## Admin exception review

Open Admin > Thanh toán > Đối soát chuyển khoản ngân hàng.

| Scenario | Expected classification | Allowed action |
|---|---|---|
| Exact reference, amount, recipient and valid time | Có thể đối soát | Automatic reconcile |
| Wrong/missing reference, exact amount, correct recipient and valid time | Sai nội dung | Admin may manually match a suggested eligible instruction |
| Exact reference, wrong amount | Sai số tiền | No direct settlement |
| Exact reference, wrong receiving account | Sai tài khoản nhận | No direct settlement |
| Instruction expired or transfer outside its validity window | Ngoài thời hạn | No direct settlement |
| Instruction already completed/manual-approved | Giao dịch trùng | No further credit |
| Order is cancelled, returned, already paid or otherwise ineligible | Không đủ điều kiện | No direct settlement |
| No plausible instruction | Chưa tìm thấy | No direct settlement |

## Manual reconciliation safeguards

1. Select a candidate instruction for a reference-mismatch transaction.
2. Enter a reason with at least 8 characters.
3. Confirm the operation.
4. Expected:
   - The transaction is linked to the selected instruction.
   - The instruction becomes MANUAL_APPROVED.
   - processedByAdminId and adminNote are populated.
   - An eligible order is marked PAID and advances to PROCESSING, or an eligible wallet top-up is credited once.
5. Try the same transaction again; it must be rejected as already processed.
6. Try a candidate with a different amount, receiving account, expired window, or ineligible order; the operation must be rejected.

## Authorization and regression

- Unauthenticated/non-Admin requests to the manual reconciliation endpoint must be rejected.
- A missing or too-short reason must be rejected.
- Existing exact-match automatic reconciliation must continue to work.
- Existing COD payment confirmation and wallet operations must remain unaffected.

## Local verification

From the project root:

```powershell
git pull --ff-only origin release/v1.3.0
npm run build

cd frontend
npm run build
cd ..
```

Builds and runtime tests still need to be run in the local environment before acceptance.
