# Commission Lifecycle 2.0 — Acceptance Test Plan

## Deployment

Run from the repository root:

```powershell
git pull --ff-only origin release/v1.3.0
npx prisma migrate deploy
npx prisma generate
npm run build
```

Then build the frontend:

```powershell
cd frontend
npm run build
cd ..
```

## Expected workflow

1. A commission is created as `PENDING` when its order is delivered.
2. Admin can start review only when the order is `DELIVERED`, payment is `PAID`, commission eligibility metadata exists, and there is no pending return request.
3. Admin approval starts a 180-second protection window. The commission remains `PENDING` during this window.
4. During the window, order status changes, payment status changes, member return requests, and admin return approval must be rejected by the backend.
5. After 180 seconds, the scheduler rechecks order and return state. If still valid, it changes commission to `APPROVED`, clears the lock, and the payout scheduler credits the referrer's wallet and marks it `PAID`.
6. If the final validation fails, the commission remains `PENDING` and the lock is cleared so Admin can review the exception.

## Acceptance cases

- [ ] Unpaid or not-yet-delivered order: approval is rejected.
- [ ] Order with a pending return request: approval is rejected.
- [ ] Valid delivered + paid order: Admin sees the approval action.
- [ ] Immediately after approval: order row contains a lock expiry about 3 minutes in the future; commission is still `PENDING`.
- [ ] During the lock: PATCH `/admin/orders/:id/status` returns HTTP 409.
- [ ] During the lock: POST `/returns` returns HTTP 409.
- [ ] During the lock: payment status mutation and admin return approval return HTTP 409.
- [ ] After 3 minutes: scheduler finalizes commission; verify commission becomes `PAID` and the referrer's wallet receives exactly one commission credit.
- [ ] Retry the approval or payout endpoint: no duplicate wallet credit is created.
- [ ] Verify the admin action appears in `/admin/audit-logs` with the acting admin and route.

## Notes

- The 180-second lock uses real server time, not Demo Clock.
- Manual approval can bypass the former 72/120-hour waiting period, but cannot bypass delivered, paid, and no-pending-return safeguards.
- Loyalty redemption and earning rules are unchanged.
